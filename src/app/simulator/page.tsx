'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SidebarLayout from '../sidebar-layout';
import ForbiddenPanel from '@/components/ForbiddenPanel';
import { canManagePayments, canManageSettings, canManageUsers } from '@/lib/admin-permissions';

type Customer = {
  userId: string;
  name: string;
  email: string;
  modules: string[];
  status: string;
  amountPaid: number;
  firstActivatedAt?: string;
  lastOpenedAt?: string;
  deviceName?: string;
};

type ModulePrice = { id: string; name: string; price: number };

export default function SimulatorAdminPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [canPrice, setCanPrice] = useState(false);
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [prices, setPrices] = useState<ModulePrice[]>([]);
  const [placeholder, setPlaceholder] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const headers = () => ({
    Authorization: `Bearer ${localStorage.getItem('adminToken')}`,
    'Content-Type': 'application/json',
  });

  const load = useCallback(async (query = '') => {
    const base = process.env.NEXT_PUBLIC_BACKEND_URL;
    const res = await fetch(`${base}/api/admin/simulator/customers?search=${encodeURIComponent(query)}`, {
      credentials: 'include',
      headers: headers(),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load customers');
    setCustomers(data.data.customers);
  }, []);

  useEffect(() => {
    (async () => {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        router.push('/auth/signin');
        return;
      }
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/session`, {
          credentials: 'include',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          router.push('/auth/signin');
          return;
        }
        const session = await res.json();
        const admin = session.data.admin;
        const ok = canManageUsers(admin) || canManagePayments(admin) || canManageSettings(admin);
        setAllowed(ok);
        setCanPrice(canManageSettings(admin) || canManagePayments(admin));
        if (!ok) return;
        await load();
        const priceRes = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/simulator/prices`, {
          credentials: 'include',
          headers: { Authorization: `Bearer ${token}` },
        });
        const priceData = await priceRes.json();
        if (priceRes.ok && priceData.success) {
          setPrices(priceData.data.modules);
          setPlaceholder(Boolean(priceData.data.placeholder));
        }
      } catch {
        setError('Failed to load simulator customers');
      } finally {
        setLoading(false);
      }
    })();
  }, [load, router]);

  const savePrices = async () => {
    setSaving(true);
    setError(null);
    try {
      const body = { prices: Object.fromEntries(prices.map((m) => [m.id, Number(m.price)])) };
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/simulator/prices`, {
        method: 'PUT',
        credentials: 'include',
        headers: headers(),
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not save prices');
      setPrices(data.data.modules);
      setPlaceholder(Boolean(data.data.placeholder));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save prices');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SidebarLayout>
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-red-600" />
        </div>
      </SidebarLayout>
    );
  }

  if (!allowed) {
    return (
      <SidebarLayout>
        <ForbiddenPanel permission="manage_users" />
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">IoT Simulator</h1>
          <p className="mt-1 text-sm text-gray-500">Customers, modules, payments and devices.</p>
        </div>

        <div className="rounded-lg bg-white p-4 shadow">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-gray-900">Module prices</h2>
            {placeholder && <span className="text-xs font-medium text-amber-700">Placeholder prices</span>}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {prices.map((mod) => (
              <label key={mod.id} className="text-xs text-gray-600">
                {mod.name}
                <input
                  type="number"
                  min={1}
                  disabled={!canPrice}
                  value={mod.price}
                  onChange={(e) =>
                    setPrices((rows) => rows.map((row) => (row.id === mod.id ? { ...row, price: Number(e.target.value) } : row)))
                  }
                  className="mt-1 w-full rounded border border-gray-200 px-2 py-1.5 text-sm"
                />
              </label>
            ))}
          </div>
          {canPrice && (
            <button
              type="button"
              onClick={savePrices}
              disabled={saving}
              className="mt-3 rounded bg-red-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save prices'}
            </button>
          )}
        </div>

        <div className="rounded-lg bg-white shadow">
          <div className="flex gap-2 border-b p-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email"
              className="w-full max-w-sm rounded border border-gray-200 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => load(search).catch(() => setError('Search failed'))}
              className="rounded border px-3 py-2 text-sm"
            >
              Search
            </button>
          </div>
          {error && <p className="px-4 pt-3 text-sm text-red-600">{error}</p>}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Modules</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Device</th>
                  <th className="px-4 py-3">Last opened</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {customers.map((row) => (
                  <tr key={row.userId} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <Link href={`/simulator/${row.userId}`} className="font-medium text-blue-600">
                        {row.name || 'Unnamed'}
                      </Link>
                      <p className="text-xs text-gray-500">{row.email}</p>
                      <p className="text-xs text-gray-400">{row.userId}</p>
                    </td>
                    <td className="px-4 py-3">{row.modules.join(', ') || '—'}</td>
                    <td className="px-4 py-3">₹{row.amountPaid.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 capitalize">{row.status}</td>
                    <td className="px-4 py-3">{row.deviceName || '—'}</td>
                    <td className="px-4 py-3">
                      {row.lastOpenedAt ? new Date(row.lastOpenedAt).toLocaleString('en-IN') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {customers.length === 0 && <p className="p-8 text-center text-gray-500">No simulator customers yet</p>}
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}
