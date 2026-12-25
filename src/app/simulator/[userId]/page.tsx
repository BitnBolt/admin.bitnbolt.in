'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import SidebarLayout from '../../sidebar-layout';
import ForbiddenPanel from '@/components/ForbiddenPanel';
import { canManageUsers } from '@/lib/admin-permissions';

const MODULES = [
  ['lab', 'Embedded Lab'],
  ['c', 'C Learning'],
  ['py', 'Python Learning'],
  ['web', 'Web Dev'],
  ['full', 'Full Access'],
] as const;

type Detail = {
  userId: string;
  name: string;
  email: string;
  modules: string[];
  owned: string[];
  status: string;
  blocked: boolean;
  deviceName: string;
  deviceId: string;
  firstActivatedAt?: string;
  lastOpenedAt?: string;
  orders: Array<{ orderId: string; modules: string[]; amount: number; status: string; paidAt?: string; createdAt: string }>;
};

export default function SimulatorCustomerPage() {
  const { userId } = useParams<{ userId: string }>();
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/simulator/customers/${userId}`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${localStorage.getItem('adminToken')}` },
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load customer');
    setDetail(data.data);
  }, [userId]);

  useEffect(() => {
    (async () => {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        router.push('/auth/signin');
        return;
      }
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
      setAllowed(canManageUsers(admin) || admin.role === 'super_admin' || admin.permissions?.includes('manage_payments'));
      setCanEdit(canManageUsers(admin));
      try {
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load');
      }
    })();
  }, [load, router]);

  const act = async (action: string, module?: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/simulator/customers/${userId}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('adminToken')}`,
        },
        body: JSON.stringify({ action, module }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Action failed');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  if (!detail && !error) {
    return (
      <SidebarLayout>
        <p className="p-8 text-sm text-gray-500">Loading…</p>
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
        <Link href="/simulator/customers" className="text-sm text-blue-600">
          Back to customers
        </Link>
        {detail && (
          <>
            <div>
              <h1 className="text-xl font-bold text-gray-900">{detail.name}</h1>
              <p className="text-sm text-gray-500">{detail.email}</p>
              <p className="text-xs text-gray-400">{detail.userId}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Status', detail.status],
                ['Device', detail.deviceName || 'Not bound'],
                ['First activated', detail.firstActivatedAt ? new Date(detail.firstActivatedAt).toLocaleString('en-IN') : '—'],
                ['Last opened', detail.lastOpenedAt ? new Date(detail.lastOpenedAt).toLocaleString('en-IN') : '—'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-white p-3 shadow">
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="text-sm font-medium capitalize text-gray-900">{value}</p>
                </div>
              ))}
            </div>
            <div className="rounded-lg bg-white p-3 shadow">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">Modules</h2>
                  <p className="text-xs text-gray-500">Unlocked now: {detail.modules.join(', ') || 'none'}</p>
                </div>
                {canEdit && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={() => act('reset-device')} className="rounded border px-2.5 py-1 text-sm">
                      Reset device
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act(detail.blocked ? 'unblock' : 'block')}
                      className="rounded border px-2.5 py-1 text-sm"
                    >
                      {detail.blocked ? 'Unblock access' : 'Block access'}
                    </button>
                  </div>
                )}
              </div>
              <div className="mt-2 divide-y">
                {MODULES.map(([id, label]) => {
                  const owned = detail.owned.includes(id) || detail.owned.includes('full');
                  return (
                    <div key={id} className="flex items-center justify-between py-1.5 text-sm">
                      <span>{label}</span>
                      {canEdit && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => act(owned && (detail.owned.includes(id) || id === 'full') ? 'revoke' : 'grant', id)}
                          className="text-blue-600 disabled:opacity-50"
                        >
                          {detail.owned.includes(id) ? 'Remove' : 'Grant'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="rounded-lg bg-white p-3 shadow">
              <h2 className="text-sm font-semibold">Payments</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {detail.orders.map((order) => (
                  <li key={order.orderId} className="flex justify-between gap-3">
                    <span>
                      {order.modules.join(', ')} · {order.status}
                    </span>
                    <span>₹{order.amount.toLocaleString('en-IN')}</span>
                  </li>
                ))}
                {detail.orders.length === 0 && <li className="text-gray-500">No payments</li>}
              </ul>
            </div>
          </>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </SidebarLayout>
  );
}
