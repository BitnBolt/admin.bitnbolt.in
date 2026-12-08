'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SidebarLayout from './sidebar-layout';

type Admin = {
  id: string;
  email: string;
  admin_name: string;
  role: string;
  permissions: string[];
};

type DashboardKpis = {
  totalUsers: number;
  totalProducts: number;
  totalOrders: number;
  vendors: {
    total: number;
    active: number;
    pending: number;
    suspended: number;
  };
  period30d: {
    orders: number;
    gmv: number;
    paidOrders: number;
    paidRevenue: number;
  };
  ordersByStatus: Record<string, number>;
  attention: {
    pendingVendors: number;
    openTickets: number;
    pendingOrders: number;
    pendingCancellations: number;
    pendingReturns: number;
  };
};

type RecentOrder = {
  orderId: string;
  status: string;
  totalAmount: number;
  paymentStatus?: string;
  createdAt: string;
};

const emptyKpis: DashboardKpis = {
  totalUsers: 0,
  totalProducts: 0,
  totalOrders: 0,
  vendors: { total: 0, active: 0, pending: 0, suspended: 0 },
  period30d: { orders: 0, gmv: 0, paidOrders: 0, paidRevenue: 0 },
  ordersByStatus: {},
  attention: {
    pendingVendors: 0,
    openTickets: 0,
    pendingOrders: 0,
    pendingCancellations: 0,
    pendingReturns: 0,
  },
};

export default function AdminDashboard() {
  const router = useRouter();
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [kpis, setKpis] = useState<DashboardKpis>(emptyKpis);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);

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
    const checkAuth = async () => {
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
      } catch (error) {
        console.error('Auth check failed:', error);
        localStorage.removeItem('adminToken');
        router.push('/auth/signin');
      } finally {
        setIsLoading(false);
      }
    };

    void checkAuth();
  }, [router]);

  const fetchDashboard = useCallback(async () => {
    setStatsLoading(true);
    setStatsError(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/dashboard`, {
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to load dashboard');
      setKpis(data.kpis || emptyKpis);
      setRecentOrders(data.recentOrders || []);
    } catch (error) {
      setStatsError(error instanceof Error ? error.message : 'Failed to load dashboard');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (admin) void fetchDashboard();
  }, [admin, fetchDashboard]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-red-600" />
      </div>
    );
  }

  if (!admin) return null;

  const attentionItems = [
    {
      label: 'Vendors awaiting approval',
      count: kpis.attention.pendingVendors,
      href: '/vendors',
    },
    {
      label: 'Open support tickets',
      count: kpis.attention.openTickets,
      href: '/support',
    },
    {
      label: 'Pending orders',
      count: kpis.attention.pendingOrders,
      href: '/orders',
    },
    {
      label: 'Cancellation requests',
      count: kpis.attention.pendingCancellations,
      href: '/orders',
    },
    {
      label: 'Return requests',
      count: kpis.attention.pendingReturns,
      href: '/orders',
    },
  ].filter((item) => item.count > 0);

  return (
    <SidebarLayout>
      <div className="space-y-4">
        <div className="rounded-lg bg-white p-4 shadow">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="mb-1 text-xl font-bold text-gray-900">
                Welcome back, {admin.admin_name}!
              </h1>
              <p className="text-gray-600">Live platform snapshot from MongoDB.</p>
            </div>
            <button
              type="button"
              onClick={() => fetchDashboard()}
              disabled={statsLoading}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {statsLoading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>

        {statsError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {statsError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            title="Users"
            value={kpis.totalUsers.toLocaleString('en-IN')}
            subtitle="All registered buyers"
            tone="blue"
            loading={statsLoading}
          />
          <KpiCard
            title="Active vendors"
            value={kpis.vendors.active.toLocaleString('en-IN')}
            subtitle={`${kpis.vendors.total} total · ${kpis.vendors.pending} pending`}
            tone="green"
            loading={statsLoading}
          />
          <KpiCard
            title="Orders (30d)"
            value={kpis.period30d.orders.toLocaleString('en-IN')}
            subtitle={`${kpis.totalOrders.toLocaleString('en-IN')} lifetime`}
            tone="amber"
            loading={statsLoading}
          />
          <KpiCard
            title="Paid revenue (30d)"
            value={money.format(kpis.period30d.paidRevenue || 0)}
            subtitle={`GMV ${money.format(kpis.period30d.gmv || 0)}`}
            tone="violet"
            loading={statsLoading}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-lg bg-white p-4 shadow lg:col-span-1">
            <h2 className="mb-3 text-base font-semibold text-gray-900">Catalog</h2>
            <dl className="space-y-3 text-sm">
              <Row label="Products" value={kpis.totalProducts.toLocaleString('en-IN')} />
              <Row label="Suspended vendors" value={String(kpis.vendors.suspended)} />
              <Row
                label="Delivered orders"
                value={String(kpis.ordersByStatus.delivered || 0)}
              />
              <Row
                label="Cancelled orders"
                value={String(kpis.ordersByStatus.cancelled || 0)}
              />
            </dl>
          </div>

          <div className="rounded-lg bg-white p-4 shadow lg:col-span-2">
            <h2 className="mb-3 text-base font-semibold text-gray-900">Needs attention</h2>
            {statsLoading && attentionItems.length === 0 ? (
              <p className="text-sm text-gray-500">Loading…</p>
            ) : attentionItems.length === 0 ? (
              <p className="text-sm text-emerald-700">No pending vendor, ticket, or order alerts.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {attentionItems.map((item) => (
                  <li key={item.label} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="text-gray-700">{item.label}</span>
                    <Link
                      href={item.href}
                      className="rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800 hover:bg-amber-100"
                    >
                      {item.count}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="rounded-lg bg-white shadow">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <h2 className="text-base font-semibold text-gray-900">Recent orders</h2>
            <Link href="/orders" className="text-sm text-red-600 hover:underline">
              View all
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="px-5 py-8 text-sm text-gray-500">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {recentOrders.map((order) => (
                <li key={order.orderId}>
                  <Link
                    href={`/orders/${encodeURIComponent(order.orderId)}`}
                    className="flex flex-col gap-1 px-5 py-3 hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-medium text-gray-900">{order.orderId}</p>
                      <p className="text-xs text-gray-500">
                        {order.status}
                        {order.paymentStatus ? ` · pay ${order.paymentStatus}` : ''}
                      </p>
                    </div>
                    <div className="text-sm text-gray-700 sm:text-right">
                      <p>{money.format(order.totalAmount || 0)}</p>
                      <p className="text-xs text-gray-500">
                        {new Date(order.createdAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg bg-white p-4 shadow">
          <h2 className="mb-3 text-base font-semibold text-gray-900">Quick links</h2>
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <QuickLink href="/orders" label="Orders" />
            <QuickLink href="/vendors" label="Vendors" />
            <QuickLink href="/support" label="Support" />
            <QuickLink href="/leads" label="Leads" />
            <QuickLink href="/analytics" label="Analytics" />
            <QuickLink href="/products" label="Products" />
            <QuickLink href="/payouts" label="Payouts" />
            <QuickLink href="/audit" label="Audit log" />
            <QuickLink href="/settings" label="Settings" />
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  tone,
  loading,
}: {
  title: string;
  value: string;
  subtitle: string;
  tone: 'blue' | 'green' | 'amber' | 'violet';
  loading?: boolean;
}) {
  const tones = {
    blue: 'bg-blue-500',
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    violet: 'bg-violet-500',
  };

  return (
    <div className="overflow-hidden rounded-lg bg-white shadow">
      <div className="p-3.5">
        <div className="flex items-start gap-3">
          <div className={`mt-0.5 h-7 w-7 shrink-0 rounded-md ${tones[tone]}`} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-gray-500">{title}</p>
            <p className="mt-0.5 text-xl font-semibold text-gray-900">
              {loading ? '…' : value}
            </p>
            <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-gray-500">{label}</dt>
      <dd className="font-medium text-gray-900">{value}</dd>
    </div>
  );
}

function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="rounded-lg border border-gray-200 px-4 py-3 text-gray-800 hover:bg-gray-50"
    >
      {label}
    </Link>
  );
}
