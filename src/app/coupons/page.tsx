'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import SidebarLayout from '../sidebar-layout';

type AdminSession = {
  id: string;
  email: string;
  admin_name: string;
  role: string;
  permissions: string[];
};

type Coupon = {
  _id: string;
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minOrderAmount: number;
  maxDiscount?: number;
  usageLimit?: number;
  usedCount: number;
  isActive: boolean;
  expiresAt?: string;
};

export default function CouponsPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: '',
    type: 'percent' as 'percent' | 'flat',
    value: '10',
    minOrderAmount: '0',
    maxDiscount: '',
    usageLimit: '',
    expiresAt: '',
  });

  const canManage = useMemo(() => {
    if (!admin) return false;
    return admin.role === 'super_admin' || admin.permissions?.includes('manage_settings');
  }, [admin]);

  useEffect(() => {
    const checkSession = async () => {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        router.push('/auth/signin');
        return;
      }
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/session`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          localStorage.removeItem('adminToken');
          router.push('/auth/signin');
          return;
        }
        const data = await response.json();
        setAdmin(data.data.admin);
      } catch {
        localStorage.removeItem('adminToken');
        router.push('/auth/signin');
      } finally {
        setAuthLoading(false);
      }
    };
    checkSession();
  }, [router]);

  const fetchCoupons = async () => {
    if (!canManage) return;
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/coupons`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to load coupons');
      setCoupons(data.coupons || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load coupons');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (admin && canManage) fetchCoupons();
    else if (admin && !canManage) setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admin, canManage]);

  const createCoupon = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/coupons`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: form.code,
          type: form.type,
          value: Number(form.value),
          minOrderAmount: Number(form.minOrderAmount) || 0,
          maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
          usageLimit: form.usageLimit ? Number(form.usageLimit) : undefined,
          expiresAt: form.expiresAt || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to create coupon');
      setMessage(`Coupon ${data.coupon.code} created`);
      setForm({
        code: '',
        type: 'percent',
        value: '10',
        minOrderAmount: '0',
        maxDiscount: '',
        usageLimit: '',
        expiresAt: '',
      });
      await fetchCoupons();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create coupon');
    } finally {
      setSaving(false);
    }
  };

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
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-600">
          You need the <code className="text-sm bg-gray-100 px-1 rounded">manage_settings</code> permission
          to manage coupons.
        </div>
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Coupons</h1>
          <p className="text-sm text-gray-500">Create platform promo codes for checkout.</p>
        </div>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">{error}</div>}
        {message && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">{message}</div>
        )}

        <form onSubmit={createCoupon} className="bg-white rounded-lg shadow p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            required
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            placeholder="CODE"
            className="rounded-lg border border-gray-200 px-3 py-2"
          />
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value as 'percent' | 'flat' })}
            className="rounded-lg border border-gray-200 px-3 py-2"
          >
            <option value="percent">Percent</option>
            <option value="flat">Flat ₹</option>
          </select>
          <input
            required
            type="number"
            min="0"
            step="0.01"
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            placeholder="Value"
            className="rounded-lg border border-gray-200 px-3 py-2"
          />
          <input
            type="number"
            min="0"
            value={form.minOrderAmount}
            onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
            placeholder="Min order"
            className="rounded-lg border border-gray-200 px-3 py-2"
          />
          <input
            type="number"
            min="0"
            value={form.maxDiscount}
            onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
            placeholder="Max discount (optional)"
            className="rounded-lg border border-gray-200 px-3 py-2"
          />
          <input
            type="number"
            min="1"
            value={form.usageLimit}
            onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
            placeholder="Usage limit (optional)"
            className="rounded-lg border border-gray-200 px-3 py-2"
          />
          <input
            type="date"
            value={form.expiresAt}
            onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
            className="rounded-lg border border-gray-200 px-3 py-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="md:col-span-2 bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 disabled:opacity-50"
          >
            {saving ? 'Creating…' : 'Create coupon'}
          </button>
        </form>

        <div className="bg-white rounded-lg shadow overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading coupons…</div>
          ) : coupons.length === 0 ? (
            <div className="p-8 text-center text-gray-500">No coupons yet.</div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Code</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Value</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Used</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {coupons.map((coupon) => (
                  <tr key={coupon._id}>
                    <td className="px-4 py-3 text-sm font-semibold">{coupon.code}</td>
                    <td className="px-4 py-3 text-sm">{coupon.type}</td>
                    <td className="px-4 py-3 text-sm">
                      {coupon.type === 'percent' ? `${coupon.value}%` : `₹${coupon.value}`}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {coupon.usedCount}
                      {coupon.usageLimit != null ? ` / ${coupon.usageLimit}` : ''}
                    </td>
                    <td className="px-4 py-3 text-sm">{coupon.isActive ? 'Active' : 'Inactive'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </SidebarLayout>
  );
}
