'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SidebarLayout from '../../sidebar-layout';
import ForbiddenPanel from '@/components/ForbiddenPanel';
import { canManageUsers } from '@/lib/admin-permissions';

type Customer = {
  userId: string;
  name: string;
  email: string;
  modules: string[];
  status: string;
  amountPaid: number;
  lastOpenedAt?: string;
  deviceName?: string;
};

export default function SimulatorCustomersPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (query = '') => {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/simulator/customers?search=${encodeURIComponent(query)}`,
      {
        credentials: 'include',
        headers: { Authorization: `Bearer ${localStorage.getItem('adminToken')}` },
      }
    );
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
        const ok = canManageUsers(session.data.admin);
        setAllowed(ok);
        if (ok) await load();
      } catch {
        setError('Failed to load simulator customers');
      } finally {
        setLoading(false);
      }
    })();
  }, [load, router]);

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
      <div className="space-y-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Customers</h1>
          <p className="mt-1 text-sm text-gray-500">Open a customer to grant modules, reset the PC, or block access.</p>
        </div>
        <div className="rounded-lg bg-white shadow">
          <div className="flex gap-2 border-b p-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email"
              className="w-full max-w-sm rounded border border-gray-200 px-3 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={() => load(search).catch(() => setError('Search failed'))}
              className="rounded border px-3 py-1.5 text-sm"
            >
              Search
            </button>
          </div>
          {error && <p className="px-3 pt-3 text-sm text-red-600">{error}</p>}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2">Modules</th>
                  <th className="px-3 py-2">Paid</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Device</th>
                  <th className="px-3 py-2">Last opened</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {customers.map((row) => (
                  <tr key={row.userId} className="hover:bg-gray-50">
                    <td className="px-3 py-2">
                      <Link href={`/simulator/${row.userId}`} className="font-medium text-blue-600">
                        {row.name || 'Unnamed'}
                      </Link>
                      <p className="text-xs text-gray-500">{row.email}</p>
                    </td>
                    <td className="px-3 py-2">{row.modules.join(', ') || '—'}</td>
                    <td className="px-3 py-2">₹{row.amountPaid.toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2 capitalize">{row.status}</td>
                    <td className="px-3 py-2">{row.deviceName || '—'}</td>
                    <td className="px-3 py-2">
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
