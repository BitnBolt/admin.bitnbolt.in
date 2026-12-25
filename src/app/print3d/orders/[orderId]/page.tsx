'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import SidebarLayout from '../../../sidebar-layout';
import ForbiddenPanel from '@/components/ForbiddenPanel';
import { canManagePrint3d } from '@/lib/admin-permissions';
import { adminFetch } from '@/lib/admin-api';

type PrintOrderDetail = {
  id: string;
  title: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  tool: string;
  material: string;
  color: string;
  quality: string;
  quantity: number;
  weightG: number;
  rush: boolean;
  notes: string;
  amount: number;
  status: string;
  fileName?: string;
  quote?: Record<string, unknown>;
};

const STATUSES = ['paid', 'printing', 'shipped', 'completed', 'cancelled'];

export default function Print3dOrderDetailPage() {
  const router = useRouter();
  const params = useParams<{ orderId: string }>();
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<PrintOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        router.push('/auth/signin');
        return;
      }
      try {
        const sessionRes = await adminFetch('/api/admin/session');
        if (!sessionRes.ok) {
          router.push('/auth/signin');
          return;
        }
        const session = await sessionRes.json();
        const ok = canManagePrint3d(session.data.admin);
        setAllowed(ok);
        if (!ok) return;
        const res = await adminFetch(`/api/admin/print3d/orders/${params.orderId}`);
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || 'Order not found');
        setOrder(data.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load order');
      } finally {
        setLoading(false);
      }
    })();
  }, [params.orderId, router]);

  const downloadFile = async () => {
    if (!order) return;
    const res = await adminFetch(`/api/admin/print3d/orders/${order.id}?file=1`);
    if (!res.ok) {
      setError('Could not download the print file');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = order.fileName || 'print-file';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const updateStatus = async (status: string) => {
    if (!order) return;
    setSaving(true);
    try {
      const res = await adminFetch(`/api/admin/print3d/orders/${order.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not update status');
      setOrder({ ...order, status: data.data.status });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status');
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
        <ForbiddenPanel permission="manage_print3d" />
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="space-y-4">
        <Link href="/print3d/orders" className="text-sm text-blue-600">← Print orders</Link>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {order ? (
          <div className="rounded-lg bg-white p-5 shadow">
            <h1 className="text-xl font-bold text-gray-900">{order.title || 'Print order'}</h1>
            <p className="mt-1 text-sm text-gray-500">{order.status} · ₹{order.amount}</p>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-gray-500">Customer</dt><dd>{order.name} · {order.phone}<br />{order.email}</dd></div>
              <div><dt className="text-gray-500">Ship to</dt><dd>{order.address}, {order.city} {order.pincode}</dd></div>
              <div><dt className="text-gray-500">What to print</dt><dd>{order.tool || 'Uploaded file'} · {order.fileName || 'No file'}</dd></div>
              <div><dt className="text-gray-500">Material</dt><dd>{order.material}{order.color ? ` · ${order.color}` : ''} · {order.quality}</dd></div>
              <div><dt className="text-gray-500">Weight</dt><dd>{order.weightG} g × {order.quantity}{order.rush ? ' · rush' : ''}</dd></div>
              <div><dt className="text-gray-500">Notes</dt><dd className="whitespace-pre-wrap">{order.notes || '—'}</dd></div>
            </dl>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button type="button" onClick={downloadFile} className="rounded bg-gray-900 px-3 py-2 text-sm text-white">
                Download print file
              </button>
              <select
                value={STATUSES.includes(order.status) ? order.status : 'paid'}
                disabled={saving || order.status === 'payment_pending'}
                onChange={(e) => updateStatus(e.target.value)}
                className="rounded border px-3 py-2 text-sm"
              >
                {order.status === 'payment_pending' ? <option value="paid">Waiting for payment</option> : null}
                {STATUSES.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>
          </div>
        ) : null}
      </div>
    </SidebarLayout>
  );
}
