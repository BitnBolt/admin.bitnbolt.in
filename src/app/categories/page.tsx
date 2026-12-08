'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import SidebarLayout from '../sidebar-layout';
import { canManageProducts } from '@/lib/admin-permissions';
import ForbiddenPanel from '@/components/ForbiddenPanel';

type AdminSession = {
  role: string;
  permissions: string[];
};

type CategoryNode = {
  _id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  children: CategoryNode[];
};

export default function AdminCategoriesPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [tree, setTree] = useState<CategoryNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');

  const canManage = useMemo(() => canManageProducts(admin), [admin]);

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

  const fetchTree = useCallback(async () => {
    if (!canManage) return;
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/categories`, {
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to load categories');
      setTree(data.tree || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    if (admin && canManage) fetchTree();
    else if (admin && !canManage) setLoading(false);
  }, [admin, canManage, fetchTree]);

  const createCategory = async () => {
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/categories`, {
        method: 'POST',
        credentials: 'include',
                    headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          parentId: parentId || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to create');
      setName('');
      setParentId('');
      setMessage('Category created');
      await fetchTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (id: string, isActive: boolean) => {
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/categories/${id}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ isActive }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to update');
      await fetchTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    }
  };

  const deactivate = async (id: string) => {
    if (!window.confirm('Deactivate this category? Products keep the stored name.')) return;
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/categories/${id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to deactivate');
      await fetchTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to deactivate');
    }
  };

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
        <ForbiddenPanel permission="manage_products" />
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Category taxonomy</h1>
        <p className="text-sm text-gray-500">
          Top-level categories and sub-categories used by vendor product forms and shop filters.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}
      {message && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-lg text-sm">
          {message}
        </div>
      )}

      <div className="bg-white rounded-lg border border-gray-200 p-5 space-y-3">
        <h2 className="font-semibold text-gray-900">Add category</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm sm:col-span-1"
          />
          <select
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">Top-level category</option>
            {tree.map((cat) => (
              <option key={cat._id} value={cat._id}>
                Sub of {cat.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={saving || !name.trim()}
            onClick={createCategory}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Add'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading…</div>
        ) : tree.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No categories yet.</div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {tree.map((cat) => (
              <li key={cat._id} className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900">
                      {cat.name}{' '}
                      {!cat.isActive && (
                        <span className="text-xs text-red-600 font-normal">(inactive)</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-400">{cat.slug}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => toggleActive(cat._id, !cat.isActive)}
                      className="text-xs px-2 py-1 border border-gray-200 rounded"
                    >
                      {cat.isActive ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deactivate(cat._id)}
                      className="text-xs px-2 py-1 border border-red-200 text-red-600 rounded"
                    >
                      Deactivate
                    </button>
                  </div>
                </div>
                {cat.children?.length > 0 && (
                  <ul className="mt-3 ml-4 space-y-2 border-l border-gray-100 pl-4">
                    {cat.children.map((child) => (
                      <li key={child._id} className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm text-gray-800">
                            {child.name}{' '}
                            {!child.isActive && (
                              <span className="text-xs text-red-600">(inactive)</span>
                            )}
                          </p>
                          <p className="text-xs text-gray-400">{child.slug}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => toggleActive(child._id, !child.isActive)}
                            className="text-xs px-2 py-1 border border-gray-200 rounded"
                          >
                            {child.isActive ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deactivate(child._id)}
                            className="text-xs px-2 py-1 border border-red-200 text-red-600 rounded"
                          >
                            Deactivate
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
    </SidebarLayout>
  );
}
