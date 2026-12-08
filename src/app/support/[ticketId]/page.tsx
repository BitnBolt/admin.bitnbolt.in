'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import SidebarLayout from '../../sidebar-layout';
import { canManageOrders } from '@/lib/admin-permissions';
import ForbiddenPanel from '@/components/ForbiddenPanel';

type AdminSession = {
  id: string;
  role: string;
  permissions: string[];
};

type Message = {
  _id?: string;
  senderRole: string;
  senderName?: string;
  body: string;
  createdAt: string;
};

type Ticket = {
  ticketId: string;
  orderId: string;
  subject: string;
  status: string;
  reason: string;
  priority: string;
  messages: Message[];
  buyer?: { name?: string; email?: string; phoneNumber?: string } | null;
  vendor?: { shopName?: string; seller_name?: string; email?: string; phone?: string } | null;
  resolution?: { outcome?: string; note?: string } | null;
};

export default function AdminSupportTicketPage() {
  const router = useRouter();
  const params = useParams();
  const ticketId = String(params.ticketId);
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [outcome, setOutcome] = useState('other');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('under_review');

  const canManage = useMemo(() => canManageOrders(admin), [admin]);

  useEffect(() => {
    (async () => {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        router.push('/auth/signin');
        return;
      }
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
    })();
  }, [router]);

  const load = useCallback(async () => {
    if (!canManage) return;
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem('adminToken');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/support/${encodeURIComponent(ticketId)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to load');
      setTicket(data.ticket);
      setStatus(data.ticket.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [canManage, ticketId]);

  useEffect(() => {
    if (admin && canManage) load();
  }, [admin, canManage, load]);

  const patch = async (body: Record<string, unknown>) => {
    setSaving(true);
    setError(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/support/${encodeURIComponent(ticketId)}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to update');
      setTicket(data.ticket);
      setStatus(data.ticket.status);
      setMessage('');
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    await patch({ body: message.trim(), status: 'under_review' });
  };

  if (!admin) {
    return (
      <SidebarLayout>
        <div className="text-gray-500">Loading...</div>
      </SidebarLayout>
    );
  }

  if (!canManage) {
    return (
      <SidebarLayout>
        <ForbiddenPanel permission="manage_orders" />
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
    <div className="max-w-4xl space-y-4">
      <Link href="/support" className="text-sm text-indigo-600 hover:underline">
        ← All tickets
      </Link>

      {loading ? (
        <div className="bg-white rounded-lg p-8 text-center text-gray-500">Loading…</div>
      ) : !ticket ? (
        <div className="bg-white rounded-lg p-8 text-center text-gray-500">{error || 'Not found'}</div>
      ) : (
        <>
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="bg-white rounded-lg border border-gray-200 p-5 space-y-2">
            <div className="flex justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold">{ticket.subject}</h1>
                <p className="text-xs text-gray-500 mt-1">
                  {ticket.ticketId} · Order {ticket.orderId} · {ticket.reason.replace(/_/g, ' ')}
                </p>
              </div>
              <span className="text-xs px-2 py-1 rounded-full bg-gray-100 capitalize h-fit">
                {ticket.status.replace(/_/g, ' ')}
              </span>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-sm text-gray-600">
              <p>
                Buyer: {ticket.buyer?.name || ticket.buyer?.email || '—'}
                {ticket.buyer?.phoneNumber ? ` · ${ticket.buyer.phoneNumber}` : ''}
              </p>
              <p>
                Vendor: {ticket.vendor?.shopName || ticket.vendor?.seller_name || '—'}
                {ticket.vendor?.email ? ` · ${ticket.vendor.email}` : ''}
              </p>
            </div>
            {ticket.resolution && (
              <p className="text-sm text-emerald-700">
                Resolution: {ticket.resolution.outcome?.replace(/_/g, ' ')}
                {ticket.resolution.note ? ` — ${ticket.resolution.note}` : ''}
              </p>
            )}
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-5 space-y-3">
            <h2 className="font-semibold">Conversation</h2>
            {(ticket.messages || []).map((msg, idx) => (
              <div key={msg._id || idx} className="rounded-lg bg-gray-50 p-3 text-sm">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span className="font-medium capitalize">{msg.senderName || msg.senderRole}</span>
                  <span>{new Date(msg.createdAt).toLocaleString()}</span>
                </div>
                <p className="whitespace-pre-wrap">{msg.body}</p>
              </div>
            ))}
            <form onSubmit={sendMessage} className="space-y-2 border-t pt-3">
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                placeholder="Admin reply…"
              />
              <button
                type="submit"
                disabled={saving || !message.trim()}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm disabled:opacity-60"
              >
                {saving ? 'Sending…' : 'Send reply'}
              </button>
            </form>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-5 space-y-3">
            <h2 className="font-semibold">Triage / resolve</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="open">Open</option>
                  <option value="awaiting_vendor">Awaiting vendor</option>
                  <option value="awaiting_buyer">Awaiting buyer</option>
                  <option value="under_review">Under review</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Outcome</label>
                <select
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="refund">Refund</option>
                  <option value="partial_refund">Partial refund</option>
                  <option value="replace">Replace</option>
                  <option value="reject">Reject</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Resolution note (optional)"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => patch({ status })}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm"
              >
                Update status
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  patch({ resolve: true, outcome, note, status: 'resolved' })
                }
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm disabled:opacity-60"
              >
                Mark resolved
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => patch({ resolve: true, outcome, note, status: 'closed' })}
                className="px-4 py-2 bg-gray-800 text-white rounded-lg text-sm disabled:opacity-60"
              >
                Resolve & close
              </button>
            </div>
          </div>
        </>
      )}
    </div>
    </SidebarLayout>
  );
}
