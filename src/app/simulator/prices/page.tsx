'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import SidebarLayout from '../../sidebar-layout';
import ForbiddenPanel from '@/components/ForbiddenPanel';
import { canSetSimulatorPrices, canViewSimulator } from '@/lib/admin-permissions';

type ModulePrice = { id: string; name: string; summary: string; price: number };

export default function SimulatorPricesPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [canPrice, setCanPrice] = useState(false);
  const [loading, setLoading] = useState(true);
  const [prices, setPrices] = useState<ModulePrice[]>([]);
  const [placeholder, setPlaceholder] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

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
        const ok = canViewSimulator(admin);
        setAllowed(ok);
        setCanPrice(canSetSimulatorPrices(admin));
        if (!ok) return;
        const priceRes = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/simulator/prices`, {
          credentials: 'include',
          headers: { Authorization: `Bearer ${token}` },
        });
        const priceData = await priceRes.json();
        if (!priceRes.ok || !priceData.success) throw new Error(priceData.message || 'Could not load prices');
        setPrices(priceData.data.modules);
        setPlaceholder(Boolean(priceData.data.placeholder));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load prices');
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  const savePrices = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const body = { prices: Object.fromEntries(prices.map((mod) => [mod.id, Number(mod.price)])) };
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/simulator/prices`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('adminToken')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not save prices');
      setPrices(data.data.modules);
      setPlaceholder(Boolean(data.data.placeholder));
      setSaved(true);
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
        <ForbiddenPanel permission="manage_payments" />
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Module prices</h1>
            <p className="mt-1 text-sm text-gray-500">Set the price of each simulator module. Checkout uses these amounts.</p>
          </div>
          {placeholder && <span className="text-xs font-medium text-amber-700">Placeholder prices</span>}
        </div>
        <div className="rounded-lg bg-white shadow">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2">Module</th>
                  <th className="px-3 py-2">Includes</th>
                  <th className="px-3 py-2 w-40">Price (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {prices.map((mod) => (
                  <tr key={mod.id}>
                    <td className="px-3 py-2 font-medium text-gray-900">{mod.name}</td>
                    <td className="px-3 py-2 text-gray-600">{mod.summary}</td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={1}
                        disabled={!canPrice}
                        value={mod.price}
                        onChange={(e) =>
                          setPrices((rows) =>
                            rows.map((row) => (row.id === mod.id ? { ...row, price: Number(e.target.value) } : row))
                          )
                        }
                        className="w-full rounded border border-gray-200 px-2 py-1.5 text-sm"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-3 border-t px-3 py-3">
            {canPrice ? (
              <button
                type="button"
                onClick={savePrices}
                disabled={saving}
                className="rounded bg-red-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save prices'}
              </button>
            ) : (
              <p className="text-sm text-gray-500">You can view prices. Saving needs payment or settings access.</p>
            )}
            {saved && <span className="text-sm text-green-700">Prices saved</span>}
            {error && <span className="text-sm text-red-600">{error}</span>}
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}
