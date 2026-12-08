'use client';

import { useCallback, useEffect, useState } from 'react';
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

type ShipmentRow = {
  orderId: string;
  orderStatus: string;
  vendorId?: string | null;
  provider: string;
  awb?: string;
  courierName?: string;
  status?: string;
  warehouseId?: string;
  updatedAt?: string;
};

const API = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3000';

export default function DeliveryPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [shipments, setShipments] = useState<ShipmentRow[]>([]);
  const [carriers, setCarriers] = useState<Record<string, unknown> | null>(null);
  const [status, setStatus] = useState('all');
  const [provider, setProvider] = useState('all');
  const [awb, setAwb] = useState('');
  const [message, setMessage] = useState('');

  const checkAuth = useCallback(async () => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      router.push('/auth/signin');
      return;
    }
    const res = await fetch(`${API}/api/admin/session`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      localStorage.removeItem('adminToken');
      router.push('/auth/signin');
      return;
    }
    const data = await res.json();
    setAdmin(data.admin);
  }, [router]);

  const load = useCallback(async () => {
    const token = localStorage.getItem('adminToken');
    if (!token) return;
    const params = new URLSearchParams();
    if (status !== 'all') params.set('status', status);
    if (provider !== 'all') params.set('provider', provider);
    if (awb.trim()) params.set('awb', awb.trim());

    const res = await fetch(`${API}/api/admin/delivery?${params}`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      setShipments(data.shipments || []);
      setCarriers(data.carriers || null);
    } else {
      setMessage(data.message || 'Failed to load deliveries');
    }
  }, [status, provider, awb]);

  useEffect(() => {
    (async () => {
      await checkAuth();
      setLoading(false);
    })();
  }, [checkAuth]);

  useEffect(() => {
    if (admin && canManageOrders(admin)) {
      load();
    }
  }, [admin, load]);

  const refreshTrack = async (row: ShipmentRow) => {
    if (!row.awb) return;
    const token = localStorage.getItem('adminToken');
    const res = await fetch(`${API}/api/admin/delivery`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'refresh',
        awb: row.awb,
        provider: String(row.provider || 'shiprocket').toLowerCase().includes('delhivery')
          ? 'delhivery'
          : 'shiprocket',
      }),
    });
    const data = await res.json();
    setMessage(
      res.ok
        ? `Track ${row.awb}: ${data.tracking?.status || 'ok'}`
        : data.message || 'Refresh failed'
    );
  };

  const cancelShipment = async (row: ShipmentRow) => {
    if (!row.awb && !row.orderId) return;
    if (!confirm(`Cancel shipment for ${row.orderId}?`)) return;
    const token = localStorage.getItem('adminToken');
    const res = await fetch(`${API}/api/shipping/cancel`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ orderId: row.orderId, awb: row.awb, vendorId: row.vendorId }),
    });
    const data = await res.json();
    setMessage(res.ok ? 'Cancelled' : data.message || 'Cancel failed');
    if (res.ok) load();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600" />
      </div>
    );
  }

  if (admin && !canManageOrders(admin)) {
    return (
      <SidebarLayout>
        <ForbiddenPanel permission="manage_orders" />
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Delivery</h1>
            <p className="text-sm text-gray-600">Shipments across Shiprocket and Delhivery</p>
          </div>
          <button
            type="button"
            onClick={load}
            className="rounded-lg bg-gray-900 px-3 py-2 text-sm text-white"
          >
            Refresh
          </button>
        </div>

        {carriers && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border bg-white p-3.5 shadow-sm">
              <p className="text-xs font-medium uppercase text-gray-500">Shiprocket</p>
              <p className="text-sm font-semibold text-gray-900">
                {carriers.shiprocketConfigured ? 'Configured' : 'Missing credentials'}
              </p>
              <p className="mt-1 font-mono text-xs text-gray-500">
                {String(carriers.shiprocketWebhook)}
              </p>
            </div>
            <div className="rounded-lg border bg-white p-3.5 shadow-sm">
              <p className="text-xs font-medium uppercase text-gray-500">Delhivery</p>
              <p className="text-sm font-semibold text-gray-900">
                {carriers.delhiveryConfigured ? 'Configured' : 'Missing credentials'}
              </p>
              <p className="mt-1 font-mono text-xs text-gray-500">
                {String(carriers.delhiveryWebhook)}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border px-3 py-2 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="created">Created</option>
            <option value="in_transit">In transit</option>
            <option value="out_for_delivery">Out for delivery</option>
            <option value="delivered">Delivered</option>
            <option value="rto">RTO</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="rounded-lg border px-3 py-2 text-sm"
          >
            <option value="all">All providers</option>
            <option value="shiprocket">Shiprocket</option>
            <option value="delhivery">Delhivery</option>
          </select>
          <input
            value={awb}
            onChange={(e) => setAwb(e.target.value)}
            placeholder="AWB"
            className="rounded-lg border px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={load}
            className="rounded-lg border px-3 py-2 text-sm"
          >
            Filter
          </button>
        </div>

        {message && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {message}
          </div>
        )}

        <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2">Order</th>
                <th className="px-3 py-2">Provider</th>
                <th className="px-3 py-2">AWB</th>
                <th className="px-3 py-2">Courier</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {shipments.map((row) => (
                <tr key={`${row.orderId}-${row.awb || row.vendorId}`} className="border-b last:border-0">
                  <td className="px-3 py-2">
                    <Link className="font-medium text-indigo-700 hover:underline" href={`/orders/${row.orderId}`}>
                      {row.orderId}
                    </Link>
                    <div className="text-xs text-gray-500">{row.orderStatus}</div>
                  </td>
                  <td className="px-3 py-2 capitalize">{row.provider}</td>
                  <td className="px-3 py-2 font-mono text-xs">{row.awb || '—'}</td>
                  <td className="px-3 py-2">{row.courierName || '—'}</td>
                  <td className="px-3 py-2">{row.status || '—'}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => refreshTrack(row)}
                        className="rounded border px-2 py-1 text-xs"
                        disabled={!row.awb}
                      >
                        Track
                      </button>
                      <button
                        type="button"
                        onClick={() => cancelShipment(row)}
                        className="rounded border border-red-200 px-2 py-1 text-xs text-red-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {shipments.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-gray-500">
                    No shipments found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </SidebarLayout>
  );
}
