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

type AuditLog = {
  _id: string;
  adminId: string;
  adminName?: string;
  adminEmail?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  summary: string;
  meta?: Record<string, unknown>;
  ip?: string;
  createdAt: string;
};

const RESOURCE_TYPES = [
  '',
  'settings',
  'payout',
  'product',
  'vendor',
  'order',
  'coupon',
  'category',
  'support_ticket',
  'admin',
];

export default function AuditLogPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [resourceType, setResourceType] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);

  const canView = useMemo(() => {
    if (!admin) return false;
    if (admin.role === 'super_admin') return true;
    return (
      admin.permissions?.includes('manage_admins') ||
      admin.permissions?.includes('manage_settings')
    );
  }, [admin]);

  useEffect(() => {
    (async () => {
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
    })();
  }, [router]);

  const fetchLogs = useCallback(async () => {
    if (!canView) return;
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('adminToken');
      const params = new URLSearchParams({
        page: String(page),
        limit: '40',
      });
      if (appliedQ.trim()) params.set('q', appliedQ.trim());
      if (resourceType) params.set('resourceType', resourceType);

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/audit-logs?${params}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to load audit logs');
      setLogs(data.logs || []);
      setPages(data.pagination?.pages || 1);
      setTotal(data.pagination?.total || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [canView, page, appliedQ, resourceType]);

  useEffect(() => {
    if (admin && canView) fetchLogs();
    else if (admin && !canView) setLoading(false);
  }, [admin, canView, fetchLogs]);

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedQ(q.trim());
  };

  if (authLoading) {
    return (
      <SidebarLayout>
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
          Loading…
        </div>
      </SidebarLayout>
    );
  }

  if (!canView) {
    return (
      <SidebarLayout>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-amber-900">
          You need <code>manage_admins</code> or <code>manage_settings</code> to view the audit log.
        </div>
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Audit log</h1>
          <p className="mt-1 text-sm text-slate-600">
            Trail of admin actions on pricing, settings, vendors, orders, and more.
          </p>
        </div>

        <form
          onSubmit={onSearch}
          className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-end"
        >
          <label className="flex-1 text-sm">
            <span className="mb-1 block text-slate-600">Search</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Summary, admin, action, resource id…"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm sm:w-48">
            <span className="mb-1 block text-slate-600">Resource</span>
            <select
              value={resourceType}
              onChange={(e) => {
                setResourceType(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {RESOURCE_TYPES.map((t) => (
                <option key={t || 'all'} value={t}>
                  {t || 'All types'}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Filter
          </button>
        </form>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 text-sm text-slate-600">
            <span>
              {total} event{total === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={() => fetchLogs()}
              className="text-slate-700 underline-offset-2 hover:underline"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500">Loading logs…</div>
          ) : logs.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500">No audit events yet.</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {logs.map((log) => {
                const open = expanded === log._id;
                return (
                  <li key={log._id} className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setExpanded(open ? null : log._id)}
                      className="flex w-full flex-col gap-1 text-left sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
                            {log.action}
                          </span>
                          <span className="text-xs uppercase tracking-wide text-slate-400">
                            {log.resourceType}
                            {log.resourceId ? ` · ${log.resourceId}` : ''}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-900">{log.summary}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {log.adminName || log.adminEmail || 'Admin'}
                          {log.ip ? ` · ${log.ip}` : ''}
                        </p>
                      </div>
                      <time className="shrink-0 text-xs text-slate-500" dateTime={log.createdAt}>
                        {new Date(log.createdAt).toLocaleString('en-IN')}
                      </time>
                    </button>
                    {open && log.meta && Object.keys(log.meta).length > 0 && (
                      <pre className="mt-2 overflow-x-auto rounded-md bg-slate-50 p-3 text-xs text-slate-700">
                        {JSON.stringify(log.meta, null, 2)}
                      </pre>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-slate-600">
                Page {page} of {pages}
              </span>
              <button
                type="button"
                disabled={page >= pages}
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </SidebarLayout>
  );
}
