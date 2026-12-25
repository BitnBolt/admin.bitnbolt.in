'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import SidebarLayout from '../../sidebar-layout';
import ForbiddenPanel from '@/components/ForbiddenPanel';
import { canManagePrint3d } from '@/lib/admin-permissions';
import { adminFetch } from '@/lib/admin-api';

type DownloadRow = {
  id: string;
  email: string;
  title: string;
  tool: string;
  fileName: string;
  material: string;
  weightG: number;
  amount: number;
  paidAt?: string;
};

export default function Print3dDownloadsPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<DownloadRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await adminFetch('/api/admin/print3d/downloads');
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load downloads');
    setRows(data.data.downloads);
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
        setError('Failed to load downloads');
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
          <h1 className="text-xl font-bold text-gray-900">Paid Print 3D downloads</h1>
          <p className="mt-1 text-sm text-gray-500">Each paid export, with the tool, weight, and amount.</p>
        </div>
        <div className="rounded-lg bg-white shadow">
          {error && <p className="px-3 pt-3 text-sm text-red-600">{error}</p>}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2">Design</th>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2">Tool</th>
                  <th className="px-3 py-2">File</th>
                  <th className="px-3 py-2">Weight</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-3 py-2">{row.title}</td>
                    <td className="px-3 py-2">{row.email}</td>
                    <td className="px-3 py-2">{row.tool || '—'}</td>
                    <td className="px-3 py-2">{row.fileName || '—'}</td>
                    <td className="px-3 py-2">{row.weightG} g · {row.material}</td>
                    <td className="px-3 py-2">₹{row.amount}</td>
                    <td className="px-3 py-2">{row.paidAt ? new Date(row.paidAt).toLocaleString('en-IN') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <p className="p-8 text-center text-gray-500">No paid downloads yet</p>}
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}
