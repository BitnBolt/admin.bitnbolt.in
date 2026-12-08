'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import SidebarLayout from '../sidebar-layout';

type AdminSession = {
  id: string;
  email: string;
  admin_name: string;
  role: string;
  permissions: string[];
};

type DueVendor = {
  vendorId: string;
  shopName: string;
  seller_name?: string;
  email?: string;
  earned: number;
  paid: number;
  due: number;
  deliveredOrderCount: number;
  payoutCount: number;
  lastPaidAt?: string | null;
  payoutAccount?: {
    accountHolder?: string;
    accountNumber?: string;
    ifsc?: string;
    upiId?: string;
    bankName?: string;
  };
};

type PayoutRow = {
  _id: string;
  amount: number;
  method: string;
  utr?: string;
  paidAt: string;
  notes?: string;
  orderIds?: string[];
  recordedByName?: string;
  vendorId?: {
    _id: string;
    shopName?: string;
    seller_name?: string;
    email?: string;
  };
};

export default function PayoutsPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dues, setDues] = useState<DueVendor[]>([]);
  const [totals, setTotals] = useState({ earned: 0, paid: 0, due: 0 });
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    vendorId: '',
    amount: '',
    method: 'bank_transfer',
    utr: '',
    paidAt: new Date().toISOString().slice(0, 10),
    orderIds: '',
    notes: '',
  });

  const canManage = useMemo(() => {
    if (!admin) return false;
    return admin.role === 'super_admin' || admin.permissions?.includes('manage_payments');
  }, [admin]);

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

  const loadData = useCallback(async () => {
    if (!canManage) return;
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('adminToken');
      const [dueRes, listRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/payouts/due`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/payouts?limit=30`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      const dueData = await dueRes.json();
      const listData = await listRes.json();
      if (!dueRes.ok) throw new Error(dueData.message || 'Failed to load dues');
      if (!listRes.ok) throw new Error(listData.message || 'Failed to load payouts');
      setDues(dueData.vendors || []);
      setTotals(dueData.totals || { earned: 0, paid: 0, due: 0 });
      setPayouts(listData.payouts || []);
      if (!form.vendorId && dueData.vendors?.length) {
        const firstDue = dueData.vendors.find((v: DueVendor) => v.due > 0) || dueData.vendors[0];
        setForm((prev) => ({
          ...prev,
          vendorId: firstDue.vendorId,
          amount: firstDue.due > 0 ? String(firstDue.due) : prev.amount,
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payout data');
    } finally {
      setLoading(false);
    }
  }, [canManage, form.vendorId]);

  useEffect(() => {
    if (admin && canManage) loadData();
    else if (admin && !canManage) setLoading(false);
  }, [admin, canManage, loadData]);

  const selectedDue = dues.find((d) => d.vendorId === form.vendorId);

  const recordPayout = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/payouts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          vendorId: form.vendorId,
          amount: Number(form.amount),
          method: form.method,
          utr: form.utr || undefined,
          paidAt: form.paidAt,
          orderIds: form.orderIds,
          notes: form.notes || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to record payout');
      setMessage(`Recorded ${money.format(Number(form.amount))} payout`);
      setForm((prev) => ({
        ...prev,
        amount: '',
        utr: '',
        orderIds: '',
        notes: '',
        paidAt: new Date().toISOString().slice(0, 10),
      }));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payout');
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
          You need the <code className="text-sm bg-gray-100 px-1 rounded">manage_payments</code>{' '}
          permission to manage vendor payouts.
        </div>
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Vendor payouts</h1>
          <p className="text-sm text-gray-500">
            Manual monitoring only — record bank/UPI transfers you already made. No automatic
            payouts.
          </p>
        </div>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">{error}</div>}
        {message && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
            {message}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-lg shadow p-5">
            <p className="text-sm text-gray-500">Delivered earnings</p>
            <p className="text-2xl font-bold text-gray-900">{money.format(totals.earned)}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-5">
            <p className="text-sm text-gray-500">Already paid out</p>
            <p className="text-2xl font-bold text-gray-900">{money.format(totals.paid)}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-5">
            <p className="text-sm text-gray-500">Still due</p>
            <p className="text-2xl font-bold text-amber-700">{money.format(totals.due)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form onSubmit={recordPayout} className="xl:col-span-1 bg-white rounded-lg shadow p-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">Record a transfer</h2>
            <div>
              <label className="text-sm text-gray-600">Vendor</label>
              <select
                required
                value={form.vendorId}
                onChange={(e) => {
                  const vendorId = e.target.value;
                  const due = dues.find((d) => d.vendorId === vendorId);
                  setForm((prev) => ({
                    ...prev,
                    vendorId,
                    amount: due && due.due > 0 ? String(due.due) : prev.amount,
                  }));
                }}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
              >
                <option value="">Select vendor</option>
                {dues.map((vendor) => (
                  <option key={vendor.vendorId} value={vendor.vendorId}>
                    {vendor.shopName} · due {money.format(vendor.due)}
                  </option>
                ))}
              </select>
            </div>

            {selectedDue?.payoutAccount?.accountNumber && (
              <div className="text-xs bg-gray-50 border border-gray-100 rounded-lg p-3 space-y-1">
                <p className="font-medium text-gray-800">Payout account</p>
                <p>{selectedDue.payoutAccount.accountHolder}</p>
                <p>
                  ****{String(selectedDue.payoutAccount.accountNumber).slice(-4)} ·{' '}
                  {selectedDue.payoutAccount.ifsc}
                </p>
                {selectedDue.payoutAccount.upiId && <p>UPI: {selectedDue.payoutAccount.upiId}</p>}
              </div>
            )}

            <div>
              <label className="text-sm text-gray-600">Amount (₹)</label>
              <input
                required
                type="number"
                min="1"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="text-sm text-gray-600">Method</label>
              <select
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
              >
                <option value="bank_transfer">Bank transfer</option>
                <option value="upi">UPI</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="text-sm text-gray-600">UTR / reference</label>
              <input
                value={form.utr}
                onChange={(e) => setForm({ ...form, utr: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
                placeholder="Bank UTR / UPI ref"
              />
            </div>
            <div>
              <label className="text-sm text-gray-600">Paid on</label>
              <input
                required
                type="date"
                value={form.paidAt}
                onChange={(e) => setForm({ ...form, paidAt: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="text-sm text-gray-600">Order IDs (optional)</label>
              <input
                value={form.orderIds}
                onChange={(e) => setForm({ ...form, orderIds: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
                placeholder="BB-2026-123456, BB-2026-123457"
              />
            </div>
            <div>
              <label className="text-sm text-gray-600">Notes</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 min-h-[80px]"
              />
            </div>
            <button
              type="submit"
              disabled={saving || !form.vendorId}
              className="w-full bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Record payout'}
            </button>
          </form>

          <div className="xl:col-span-2 space-y-6">
            <section className="bg-white rounded-lg shadow overflow-x-auto">
              <div className="px-6 py-4 border-b border-gray-100">
                <h2 className="text-lg font-semibold text-gray-900">Amounts due by vendor</h2>
              </div>
              {loading ? (
                <div className="p-8 text-center text-gray-500">Loading…</div>
              ) : dues.length === 0 ? (
                <div className="p-8 text-center text-gray-500">No delivered vendor earnings yet.</div>
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Vendor
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Earned
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Paid
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Due
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {dues.map((vendor) => (
                      <tr key={vendor.vendorId}>
                        <td className="px-4 py-3 text-sm">
                          <p className="font-medium text-gray-900">{vendor.shopName}</p>
                          <p className="text-xs text-gray-500">{vendor.email}</p>
                        </td>
                        <td className="px-4 py-3 text-sm">{money.format(vendor.earned)}</td>
                        <td className="px-4 py-3 text-sm">{money.format(vendor.paid)}</td>
                        <td className="px-4 py-3 text-sm font-semibold text-amber-700">
                          {money.format(vendor.due)}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                vendorId: vendor.vendorId,
                                amount: vendor.due > 0 ? String(vendor.due) : prev.amount,
                              }))
                            }
                            className="text-red-600 hover:underline"
                          >
                            Fill form
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="bg-white rounded-lg shadow overflow-x-auto">
              <div className="px-6 py-4 border-b border-gray-100">
                <h2 className="text-lg font-semibold text-gray-900">Recent recorded payouts</h2>
              </div>
              {payouts.length === 0 ? (
                <div className="p-8 text-center text-gray-500">No payouts recorded yet.</div>
              ) : (
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Date
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Vendor
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Amount
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        UTR
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        By
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {payouts.map((payout) => (
                      <tr key={payout._id}>
                        <td className="px-4 py-3 text-sm">
                          {new Date(payout.paidAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {typeof payout.vendorId === 'object'
                            ? payout.vendorId.shopName || payout.vendorId.seller_name
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-sm font-medium">
                          {money.format(payout.amount)}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">{payout.utr || '—'}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {payout.recordedByName || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}
