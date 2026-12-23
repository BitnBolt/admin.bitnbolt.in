'use client';

import { useCallback, useEffect, useState } from 'react';

interface Payment {
  _id: string;
  kind: 'certificate_fee' | 'stipend';
  amount: number;
  status: string;
  reference?: string;
  paidAt?: string;
  createdAt: string;
}

const emptyStipend = { amount: '', method: 'bank_transfer', reference: '', paidAt: '', notes: '' };

/** Payment history, private certificate link and stipend recording for one application. */
export function ApplicationPayments({
  applicationId,
  canRecordStipend,
}: {
  applicationId: string;
  canRecordStipend: boolean;
}) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [certificateUrl, setCertificateUrl] = useState<string | null>(null);
  const [form, setForm] = useState(emptyStipend);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const base = `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/career/applications/${applicationId}`;

  const load = useCallback(async () => {
    try {
      const res = await fetch(base, {
        credentials: 'include',
        headers: { Authorization: `Bearer ${localStorage.getItem('adminToken')}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message);
      setPayments(data.data.payments || []);
      setCertificateUrl(data.data.certificateUrl);
    } catch {
      setError('Failed to load payments');
    }
  }, [base]);

  useEffect(() => {
    load();
  }, [load]);

  const recordStipend = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`${base}/stipend`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('adminToken')}`,
        },
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'Failed to record stipend');
        return;
      }
      setForm(emptyStipend);
      await load();
    } catch {
      setError('Failed to record stipend');
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async () => {
    if (!certificateUrl) return;
    try {
      await navigator.clipboard.writeText(certificateUrl);
      setCopied(true);
    } catch {
      setError('Could not copy the link');
    }
  };

  const field = 'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm';

  return (
    <div className="space-y-3 border-t border-gray-200 pt-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-700">Payments</p>
        {certificateUrl && (
          <button type="button" onClick={copyLink} className="text-sm text-blue-600">
            {copied ? 'Copied' : 'Copy applicant link'}
          </button>
        )}
      </div>

      {payments.length === 0 ? (
        <p className="text-sm text-gray-500">No payments yet</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {payments.map((p) => (
            <li key={p._id} className="flex justify-between gap-3">
              <span className="min-w-0 break-words text-gray-600">
                {p.kind === 'stipend' ? 'Stipend' : 'Certificate fee'} ·{' '}
                {new Date(p.paidAt || p.createdAt).toLocaleDateString('en-IN')}
                {p.reference ? ` · ${p.reference}` : ''}
              </span>
              <span className="shrink-0 font-medium">
                ₹{p.amount.toLocaleString('en-IN')} ({p.status === 'created' ? 'not paid' : p.status})
              </span>
            </li>
          ))}
        </ul>
      )}

      {canRecordStipend && (
        <div className="space-y-2 rounded-lg bg-gray-50 p-3">
          <p className="text-sm font-medium text-gray-700">Record a stipend you have sent</p>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              aria-label="Amount"
              placeholder="Amount (₹)"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className={field}
            />
            <select
              aria-label="Method"
              value={form.method}
              onChange={(e) => setForm({ ...form, method: e.target.value })}
              className={field}
            >
              <option value="bank_transfer">Bank transfer</option>
              <option value="upi">UPI</option>
              <option value="other">Other</option>
            </select>
            <input
              aria-label="UTR or reference"
              placeholder="UTR / reference"
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
              className={field}
            />
            <input
              type="date"
              aria-label="Paid on"
              value={form.paidAt}
              onChange={(e) => setForm({ ...form, paidAt: e.target.value })}
              className={field}
            />
          </div>
          <input
            aria-label="Notes"
            placeholder="Notes, e.g. December stipend"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className={field}
          />
          <button
            type="button"
            onClick={recordStipend}
            disabled={saving || !form.amount || !form.reference.trim()}
            className="rounded-lg bg-gray-900 px-3 py-2 text-sm text-white disabled:opacity-50"
          >
            {saving ? 'Recording…' : 'Record stipend'}
          </button>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
