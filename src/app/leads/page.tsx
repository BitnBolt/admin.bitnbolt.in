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

type Lead = {
  _id: string;
  type: 'contact' | 'firmware' | 'newsletter' | 'pcb';
  name?: string;
  email: string;
  phone?: string;
  company?: string;
  service?: string;
  message?: string;
  source?: string;
  status: 'new' | 'contacted' | 'closed';
  meta?: Record<string, unknown>;
  createdAt: string;
};

const TYPES = ['', 'contact', 'firmware', 'pcb', 'newsletter'] as const;
const STATUSES = ['', 'new', 'contacted', 'closed'] as const;

export default function LeadsPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('new');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<{ byStatus: Record<string, number>; byType: Record<string, number> }>({
    byStatus: {},
    byType: {},
  });
  const [expanded, setExpanded] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const canManage = useMemo(() => {
    if (!admin) return false;
    return admin.role === 'super_admin' || admin.permissions?.includes('manage_settings');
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

  const fetchLeads = useCallback(async () => {
    if (!canManage) return;
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('adminToken');
      const params = new URLSearchParams({
        page: String(page),
        limit: '40',
      });
      if (appliedQ) params.set('q', appliedQ);
      if (type) params.set('type', type);
      if (status) params.set('status', status);

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/leads?${params}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to load leads');
      setLeads(data.leads || []);
      setPages(data.pagination?.pages || 1);
      setTotal(data.pagination?.total || 0);
      setCounts(data.counts || { byStatus: {}, byType: {} });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leads');
    } finally {
      setLoading(false);
    }
  }, [canManage, page, appliedQ, type, status]);

  useEffect(() => {
    if (admin && canManage) void fetchLeads();
    else if (admin && !canManage) setLoading(false);
  }, [admin, canManage, fetchLeads]);

  const updateStatus = async (id: string, nextStatus: Lead['status']) => {
    setUpdatingId(id);
    setError(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/leads/${id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to update');
      setLeads((prev) =>
        prev
          .map((lead) => (lead._id === id ? { ...lead, status: nextStatus } : lead))
          .filter((lead) => !status || lead.status === status)
      );
      await fetchLeads();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setUpdatingId(null);
    }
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

  if (!canManage) {
    return (
      <SidebarLayout>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-amber-900">
          You need <code>manage_settings</code> to view the leads inbox.
        </div>
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Leads</h1>
          <p className="mt-1 text-sm text-slate-600">
            Contact, firmware, PCB, and newsletter inquiries from the storefront.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(['new', 'contacted', 'closed'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={`rounded-lg border px-3 py-3 text-left ${
                status === s ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white'
              }`}
            >
              <p className="text-xs uppercase tracking-wide opacity-80">{s}</p>
              <p className="mt-1 text-xl font-semibold">{counts.byStatus[s] || 0}</p>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setStatus('');
              setPage(1);
            }}
            className={`rounded-lg border px-3 py-3 text-left ${
              status === '' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white'
            }`}
          >
            <p className="text-xs uppercase tracking-wide opacity-80">All</p>
            <p className="mt-1 text-xl font-semibold">
              {Object.values(counts.byStatus).reduce((a, b) => a + b, 0)}
            </p>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setAppliedQ(q.trim());
          }}
          className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-end"
        >
          <label className="flex-1 text-sm">
            <span className="mb-1 block text-slate-600">Search</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, email, company, message…"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm sm:w-44">
            <span className="mb-1 block text-slate-600">Type</span>
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {TYPES.map((t) => (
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
              {total} lead{total === 1 ? '' : 's'}
              {type ? ` · ${type}` : ''}
            </span>
            <button
              type="button"
              onClick={() => fetchLeads()}
              className="text-slate-700 underline-offset-2 hover:underline"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500">Loading leads…</div>
          ) : leads.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500">No leads match.</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {leads.map((lead) => {
                const open = expanded === lead._id;
                return (
                  <li key={lead._id} className="px-4 py-3">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <button
                        type="button"
                        onClick={() => setExpanded(open ? null : lead._id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
                            {lead.type}
                          </span>
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-800">
                            {lead.status}
                          </span>
                          {lead.service && (
                            <span className="text-xs text-slate-400">{lead.service}</span>
                          )}
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-900">
                          {lead.name || '—'} · {lead.email}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">
                          {lead.message || lead.company || lead.source || 'No message'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {new Date(lead.createdAt).toLocaleString('en-IN')}
                          {lead.phone ? ` · ${lead.phone}` : ''}
                        </p>
                      </button>
                      <div className="flex flex-wrap gap-2">
                        {STATUSES.filter(Boolean).map((s) => (
                          <button
                            key={s}
                            type="button"
                            disabled={updatingId === lead._id || lead.status === s}
                            onClick={() => updateStatus(lead._id, s as Lead['status'])}
                            className="rounded-md border border-slate-300 px-2.5 py-1 text-xs disabled:opacity-40"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                    {open && (
                      <div className="mt-3 rounded-md bg-slate-50 p-3 text-sm text-slate-700 space-y-1">
                        {lead.company && <p>Company: {lead.company}</p>}
                        {lead.phone && <p>Phone: {lead.phone}</p>}
                        {lead.source && <p>Source: {lead.source}</p>}
                        {lead.message && (
                          <p className="whitespace-pre-wrap pt-1">{lead.message}</p>
                        )}
                        {lead.meta && Object.keys(lead.meta).length > 0 && (
                          <pre className="mt-2 overflow-x-auto text-xs">
                            {JSON.stringify(lead.meta, null, 2)}
                          </pre>
                        )}
                      </div>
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
