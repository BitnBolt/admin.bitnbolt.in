'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import SidebarLayout from '../../sidebar-layout';
import ForbiddenPanel from '@/components/ForbiddenPanel';
import { canManageUsers } from '@/lib/admin-permissions';

type AdminSession = {
  id: string;
  email: string;
  admin_name: string;
  role: string;
  permissions: string[];
};

type UserDetail = {
  _id: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  emailVerified?: boolean;
  provider?: string;
  role?: string;
  deliveryAddress?: {
    street?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
  } | null;
  createdAt?: string;
};

type OrderRow = {
  orderId: string;
  status: string;
  paymentMethod?: string;
  paymentStatus?: string;
  totalAmount: number;
  city?: string;
  createdAt?: string;
};

type Stats = {
  orderCount: number;
  totalSpent: number;
  paidSpent: number;
};

export default function AdminUserDetailPage() {
  const router = useRouter();
  const params = useParams();
  const userId = params.id as string;

  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<UserDetail | null>(null);
  const [stats, setStats] = useState<Stats>({ orderCount: 0, totalSpent: 0, paidSpent: 0 });
  const [orders, setOrders] = useState<OrderRow[]>([]);

  const canManage = useMemo(() => canManageUsers(admin), [admin]);

  const money = useMemo(
    () =>
      new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }),
    []
  );

  useEffect(() => {
    const checkSession = async () => {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        router.push('/auth/signin');
        return;
      }
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/session`, {
          credentials: 'include',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          localStorage.removeItem('adminToken');
          router.push('/auth/signin');
          return;
        }
        const data = await response.json();
        setAdmin(data.data.admin);
      } catch (err) {
        console.error('Admin session check failed', err);
        localStorage.removeItem('adminToken');
        router.push('/auth/signin');
      } finally {
        setAuthLoading(false);
      }
    };
    void checkSession();
  }, [router]);

  const load = useCallback(async () => {
    if (!canManage) return;
    const token = localStorage.getItem('adminToken');
    if (!token) {
      router.push('/auth/signin');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/users/${userId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to load user');
      setUser(data.user);
      setStats(data.stats || { orderCount: 0, totalSpent: 0, paidSpent: 0 });
      setOrders(data.recentOrders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load user');
    } finally {
      setLoading(false);
    }
  }, [canManage, router, userId]);

  useEffect(() => {
    if (admin && canManage) void load();
    else if (admin && !canManage) setLoading(false);
  }, [admin, canManage, load]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600" />
      </div>
    );
  }

  if (!admin) return null;

  if (!canManage) {
    return (
      <SidebarLayout>
        <ForbiddenPanel permission="manage_users" />
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/users" className="text-sm text-red-600 hover:underline">
              ← Back to users
            </Link>
            <h1 className="mt-1 text-xl font-bold text-gray-900">
              {user?.name || user?.email || 'User detail'}
            </h1>
            <p className="text-sm text-gray-500">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => load()}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50"
          >
            Refresh
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-lg bg-white p-10 text-center text-gray-500 shadow">Loading…</div>
        ) : !user ? (
          <div className="rounded-lg bg-white p-10 text-center text-gray-500 shadow">User not found</div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <StatCard label="Orders" value={String(stats.orderCount)} />
              <StatCard label="GMV" value={money.format(stats.totalSpent || 0)} />
              <StatCard label="Paid revenue" value={money.format(stats.paidSpent || 0)} />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="rounded-lg bg-white p-4 shadow">
                <h2 className="mb-3 text-base font-semibold text-gray-900">Profile</h2>
                <dl className="space-y-2 text-sm">
                  <Row label="Name" value={user.name || '—'} />
                  <Row label="Email" value={user.email || '—'} />
                  <Row label="Phone" value={user.phoneNumber || '—'} />
                  <Row
                    label="Email status"
                    value={user.emailVerified ? 'Verified' : 'Unverified'}
                  />
                  <Row label="Provider" value={user.provider || '—'} />
                  <Row label="Role" value={user.role || 'customer'} />
                  <Row
                    label="Joined"
                    value={
                      user.createdAt ? new Date(user.createdAt).toLocaleString('en-IN') : '—'
                    }
                  />
                </dl>
              </section>

              <section className="rounded-lg bg-white p-4 shadow">
                <h2 className="mb-3 text-base font-semibold text-gray-900">Delivery address</h2>
                {user.deliveryAddress &&
                (user.deliveryAddress.street ||
                  user.deliveryAddress.city ||
                  user.deliveryAddress.postalCode) ? (
                  <div className="space-y-1 text-sm text-gray-700">
                    <p>{user.deliveryAddress.street || '—'}</p>
                    <p>
                      {[user.deliveryAddress.city, user.deliveryAddress.state]
                        .filter(Boolean)
                        .join(', ') || '—'}
                    </p>
                    <p>
                      {[user.deliveryAddress.postalCode, user.deliveryAddress.country]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No saved delivery address.</p>
                )}
              </section>
            </div>

            <section className="overflow-hidden rounded-lg bg-white shadow">
              <div className="border-b border-gray-100 px-4 py-3">
                <h2 className="text-base font-semibold text-gray-900">Recent orders</h2>
              </div>
              {orders.length === 0 ? (
                <p className="px-5 py-8 text-sm text-gray-500">No orders yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
                          Order
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
                          Status
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
                          Payment
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
                          Amount
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
                          Date
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {orders.map((order) => (
                        <tr key={order.orderId}>
                          <td className="px-4 py-3 text-sm">
                            <Link
                              href={`/orders/${order.orderId}`}
                              className="font-medium text-red-600 hover:underline"
                            >
                              {order.orderId}
                            </Link>
                            {order.city ? (
                              <div className="text-xs text-gray-500">{order.city}</div>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700">{order.status}</td>
                          <td className="px-4 py-3 text-sm text-gray-700">
                            {[order.paymentMethod, order.paymentStatus].filter(Boolean).join(' · ') ||
                              '—'}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {money.format(order.totalAmount || 0)}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-500">
                            {order.createdAt
                              ? new Date(order.createdAt).toLocaleString('en-IN')
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </SidebarLayout>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white p-3.5 shadow">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-0.5 text-xl font-semibold text-gray-900">{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right font-medium text-gray-900">{value}</dd>
    </div>
  );
}
