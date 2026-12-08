'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SidebarLayout from '../sidebar-layout';
import { canManageOrders } from '@/lib/admin-permissions';
import ForbiddenPanel from '@/components/ForbiddenPanel';

type AdminSession = {
  id: string;
  email: string;
  admin_name: string;
  role: string;
  permissions: string[];
};

type Ticket = {
  ticketId: string;
  orderId: string;
  subject: string;
  status: string;
  reason: string;
  priority: string;
  updatedAt?: string;
  buyer?: { name?: string; email?: string } | null;
  vendor?: { shopName?: string; seller_name?: string } | null;
};

export default function AdminSupportPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');

  const canManage = useMemo(() => canManageOrders(admin), [admin]);

  useEffect(() => {
    (async () => {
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
      } catch {
        localStorage.removeItem('adminToken');
        router.push('/auth/signin');
      } finally {
        setAuthLoading(false);
      }
    })();
  }, [router]);

  const fetchTickets = useCallback(async () => {
    if (!canManage) return;
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('adminToken');
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/support${qs}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to load tickets');
      setTickets(data.tickets || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tickets');
    } finally {
      setLoading(false);
    }
  }, [canManage, statusFilter]);

  useEffect(() => {
    if (admin && canManage) fetchTickets();
    else if (admin && !canManage) setLoading(false);
  }, [admin, canManage, fetchTickets]);

  if (authLoading) {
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Support / Disputes</h1>
          <p className="text-sm text-gray-500">Buyer–seller tickets linked to marketplace orders</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="awaiting_vendor">Awaiting vendor</option>
          <option value="awaiting_buyer">Awaiting buyer</option>
          <option value="under_review">Under review</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading tickets...</div>
        ) : tickets.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No tickets found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="text-left px-4 py-3">Ticket</th>
                  <th className="text-left px-4 py-3">Order</th>
                  <th className="text-left px-4 py-3">Buyer</th>
                  <th className="text-left px-4 py-3">Vendor</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {tickets.map((ticket) => (
                  <tr key={ticket.ticketId} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/support/${ticket.ticketId}`}
                        className="font-medium text-indigo-600 hover:underline"
                      >
                        {ticket.ticketId}
                      </Link>
                      <div className="text-xs text-gray-500 line-clamp-1">{ticket.subject}</div>
                    </td>
                    <td className="px-4 py-3">{ticket.orderId}</td>
                    <td className="px-4 py-3">
                      {ticket.buyer?.name || ticket.buyer?.email || '—'}
                    </td>
                    <td className="px-4 py-3">
                      {ticket.vendor?.shopName || ticket.vendor?.seller_name || '—'}
                    </td>
                    <td className="px-4 py-3 capitalize">{ticket.status.replace(/_/g, ' ')}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {ticket.updatedAt ? new Date(ticket.updatedAt).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
    </SidebarLayout>
  );
}
