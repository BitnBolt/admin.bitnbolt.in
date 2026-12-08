'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import SidebarLayout from '../../sidebar-layout';

type AdminSession = {
  id: string;
  email: string;
  admin_name: string;
  role: string;
  permissions: string[];
};

type OrderDetail = {
  _id: string;
  orderId: string;
  status: string;
  createdAt: string;
  userId?: { name?: string; email?: string; phoneNumber?: string };
  shippingAddress: {
    fullName: string;
    phoneNumber: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  paymentDetails: {
    method: 'cod' | 'online';
    status: string;
    transactionId?: string;
    paidAt?: string;
  };
  orderSummary: {
    itemsTotal: number;
    shippingCharge: number;
    tax: number;
    totalAmount: number;
  };
  items: Array<{
    productId?: { name?: string } | string;
    vendorId?: { shopName?: string; seller_name?: string; email?: string } | string;
    quantity: number;
    finalPrice: number;
  }>;
  statusHistory: Array<{
    status: string;
    comment?: string;
    updatedBy?: string;
    timestamp: string;
  }>;
  cancellation?: {
    reason: string;
    requestedBy: string;
    requestedAt: string;
    status: string;
    refundStatus?: string;
  };
  return?: {
    reason: string;
    requestedAt: string;
    status: string;
    refundStatus?: string;
  };
};

const STATUS_OPTIONS = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

export default function AdminOrderDetailPage() {
  const router = useRouter();
  const params = useParams();
  const orderId = params.orderId as string;

  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState('');
  const [comment, setComment] = useState('');

  const canManage = useMemo(() => {
    if (!admin) return false;
    return admin.role === 'super_admin' || admin.permissions?.includes('manage_orders');
  }, [admin]);

  const currency = useMemo(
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

  const fetchOrder = useCallback(async () => {
    if (!canManage) return;
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/orders/${orderId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Failed to load order');
      }
      setOrder(data.order);
      setNextStatus(data.order.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load order');
    } finally {
      setLoading(false);
    }
  }, [canManage, orderId]);

  useEffect(() => {
    if (admin && canManage) {
      fetchOrder();
    } else if (admin && !canManage) {
      setLoading(false);
    }
  }, [admin, canManage, fetchOrder]);

  const patchOrder = async (body: Record<string, unknown>) => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/orders/${orderId}`,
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
      if (!response.ok) {
        throw new Error(data.message || 'Update failed');
      }
      setOrder(data.order);
      setNextStatus(data.order.status);
      setComment('');
      setMessage('Order updated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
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
          You need the <code className="text-sm bg-gray-100 px-1 rounded">manage_orders</code> permission
          to view order details.
        </div>
      </SidebarLayout>
    );
  }

  const productName = (item: OrderDetail['items'][number]) => {
    if (item.productId && typeof item.productId === 'object') return item.productId.name || 'Product';
    return 'Product';
  };

  const vendorName = (item: OrderDetail['items'][number]) => {
    if (item.vendorId && typeof item.vendorId === 'object') {
      return item.vendorId.shopName || item.vendorId.seller_name || item.vendorId.email || 'Vendor';
    }
    return 'Vendor';
  };

  return (
    <SidebarLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <Link href="/orders" className="text-sm text-red-600 hover:underline">
              ← Back to orders
            </Link>
            <h1 className="text-2xl font-bold text-gray-900 mt-1">Order {orderId}</h1>
            {order && (
              <p className="text-sm text-gray-500">
                Placed {new Date(order.createdAt).toLocaleString()} · Status{' '}
                <span className="font-medium text-gray-800">{order.status}</span>
              </p>
            )}
          </div>
        </div>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">{error}</div>}
        {message && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">{message}</div>
        )}

        {loading || !order ? (
          <div className="bg-white rounded-lg shadow p-10 text-center text-gray-500">Loading order...</div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 space-y-6">
              <section className="bg-white rounded-lg shadow p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Items</h2>
                <div className="space-y-3">
                  {order.items.map((item, index) => (
                    <div key={index} className="flex justify-between gap-4 border-b border-gray-100 pb-3 last:border-0">
                      <div>
                        <p className="font-medium text-gray-900">{productName(item)}</p>
                        <p className="text-sm text-gray-500">
                          {vendorName(item)} · Qty {item.quantity}
                        </p>
                      </div>
                      <p className="font-semibold text-gray-900">
                        {currency.format(item.finalPrice * item.quantity)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white rounded-lg shadow p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Customer & shipping</h2>
                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-500">Customer</p>
                    <p className="font-medium">{order.userId?.name || order.shippingAddress.fullName}</p>
                    <p>{order.userId?.email}</p>
                    <p>{order.userId?.phoneNumber || order.shippingAddress.phoneNumber}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Ship to</p>
                    <p className="font-medium">{order.shippingAddress.fullName}</p>
                    <p>{order.shippingAddress.addressLine1}</p>
                    {order.shippingAddress.addressLine2 && <p>{order.shippingAddress.addressLine2}</p>}
                    <p>
                      {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                      {order.shippingAddress.pincode}
                    </p>
                  </div>
                </div>
              </section>

              <section className="bg-white rounded-lg shadow p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Timeline</h2>
                <div className="space-y-3">
                  {order.statusHistory?.map((entry, index) => (
                    <div key={index} className="border-l-2 border-gray-200 pl-3">
                      <p className="font-medium text-gray-900">{entry.status}</p>
                      {entry.comment && <p className="text-sm text-gray-600">{entry.comment}</p>}
                      <p className="text-xs text-gray-400">
                        {entry.updatedBy ? `${entry.updatedBy} · ` : ''}
                        {new Date(entry.timestamp).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <div className="space-y-6">
              <section className="bg-white rounded-lg shadow p-6 space-y-4">
                <h2 className="text-lg font-semibold text-gray-900">Payment</h2>
                <p className="text-sm">
                  {order.paymentDetails.method.toUpperCase()} · {order.paymentDetails.status}
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {currency.format(order.orderSummary.totalAmount)}
                </p>
                {order.paymentDetails.method === 'cod' && order.paymentDetails.status === 'pending' && (
                  <button
                    disabled={saving}
                    onClick={() => patchOrder({ confirmCodPaid: true, comment: comment || undefined })}
                    className="w-full bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 disabled:opacity-50"
                  >
                    Confirm COD paid
                  </button>
                )}
                {order.paymentDetails.status === 'paid' && (
                  <button
                    disabled={saving}
                    onClick={() => patchOrder({ markRefunded: true, comment: comment || undefined })}
                    className="w-full bg-amber-600 text-white px-4 py-2 rounded-md hover:bg-amber-700 disabled:opacity-50"
                  >
                    Mark refunded
                  </button>
                )}
              </section>

              <section className="bg-white rounded-lg shadow p-6 space-y-4">
                <h2 className="text-lg font-semibold text-gray-900">Update status</h2>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2"
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Optional comment"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 min-h-[80px]"
                />
                <button
                  disabled={saving || nextStatus === order.status}
                  onClick={() => patchOrder({ status: nextStatus, comment: comment || undefined })}
                  className="w-full bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 disabled:opacity-50"
                >
                  Save status
                </button>
              </section>

              {order.cancellation && (
                <section className="bg-white rounded-lg shadow p-6 space-y-3">
                  <h2 className="text-lg font-semibold text-gray-900">Cancellation</h2>
                  <p className="text-sm text-gray-600">{order.cancellation.reason}</p>
                  <p className="text-xs text-gray-400">
                    {order.cancellation.requestedBy} · {order.cancellation.status}
                    {order.cancellation.refundStatus ? ` · refund ${order.cancellation.refundStatus}` : ''}
                  </p>
                  {order.cancellation.status === 'pending' && (
                    <div className="flex gap-2">
                      <button
                        disabled={saving}
                        onClick={() => patchOrder({ cancellationAction: 'approve' })}
                        className="flex-1 bg-green-600 text-white px-3 py-2 rounded-md text-sm disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        disabled={saving}
                        onClick={() => patchOrder({ cancellationAction: 'reject' })}
                        className="flex-1 bg-gray-700 text-white px-3 py-2 rounded-md text-sm disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </section>
              )}

              {order.return && (
                <section className="bg-white rounded-lg shadow p-6 space-y-3">
                  <h2 className="text-lg font-semibold text-gray-900">Return</h2>
                  <p className="text-sm text-gray-600">{order.return.reason}</p>
                  <p className="text-xs text-gray-400">
                    {order.return.status}
                    {order.return.refundStatus ? ` · refund ${order.return.refundStatus}` : ''}
                  </p>
                  {order.return.status === 'pending' && (
                    <div className="flex gap-2">
                      <button
                        disabled={saving}
                        onClick={() => patchOrder({ returnAction: 'approve' })}
                        className="flex-1 bg-green-600 text-white px-3 py-2 rounded-md text-sm disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        disabled={saving}
                        onClick={() => patchOrder({ returnAction: 'reject' })}
                        className="flex-1 bg-gray-700 text-white px-3 py-2 rounded-md text-sm disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    </SidebarLayout>
  );
}
