'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SidebarLayout from '../../sidebar-layout';
import ForbiddenPanel from '@/components/ForbiddenPanel';
import { canManagePrint3d } from '@/lib/admin-permissions';
import { adminFetch } from '@/lib/admin-api';

type PrintOrderRow = {
  id: string;
  title: string;
  name: string;
  email: string;
  material: string;
  weightG: number;
  quantity: number;
  amount: number;
  status: string;
  fileName: string;
  createdAt?: string;
};

export default function Print3dOrdersPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<PrintOrderRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await adminFetch('/api/admin/print3d/orders');
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load print orders');
    setOrders(data.data.orders);
  }, []);

  useEffect(() => {
    (async () => {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        router.push('/auth/signin');
        return;
      }
      try {
        const res = await adminFetch('/api/admin/session');
        if (!res.ok) {
          router.push('/auth/signin');
          return;
        }
        const session = await res.json();
        const ok = canManagePrint3d(session.data.admin);
        setAllowed(ok);
        if (ok) await load();
      } catch {
        setError('Failed to load print orders');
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
        <ForbiddenPanel permission="manage_print3d" />
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="space-y-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Print 3D orders</h1>
          <p className="mt-1 text-sm text-gray-500">Open an order to see the file, material, address, and what to print.</p>
        </div>
        <div className="rounded-lg bg-white shadow">
          {error && <p className="px-3 pt-3 text-sm text-red-600">{error}</p>}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2">Job</th>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2">Material</th>
                  <th className="px-3 py-2">Weight</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">File</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2">
                      <Link href={`/print3d/orders/${row.id}`} className="font-medium text-blue-600">
                        {row.title || 'Print order'}
                      </Link>
                      <p className="text-xs text-gray-500">{row.createdAt ? new Date(row.createdAt).toLocaleString('en-IN') : ''}</p>
                    </td>
                    <td className="px-3 py-2">
                      <p>{row.name}</p>
                      <p className="text-xs text-gray-500">{row.email}</p>
                    </td>
                    <td className="px-3 py-2">{row.material}</td>
                    <td className="px-3 py-2">{row.weightG} g × {row.quantity}</td>
                    <td className="px-3 py-2">₹{row.amount}</td>
                    <td className="px-3 py-2">{row.status}</td>
                    <td className="px-3 py-2">{row.fileName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {orders.length === 0 && <p className="p-8 text-center text-gray-500">No print orders yet</p>}
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}
