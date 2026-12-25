'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SidebarLayout from '../../sidebar-layout';
import ForbiddenPanel from '@/components/ForbiddenPanel';
import { canManageCareers } from '@/lib/admin-permissions';

type CareerUser = {
  userId: string;
  name: string;
  email: string;
  headline: string;
  location: string;
  profileComplete: boolean;
  projectCount: number;
  lastSeenAt?: string;
};

export default function CareerUsersPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<CareerUser[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (query = '') => {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/career/users?search=${encodeURIComponent(query)}`,
      {
        credentials: 'include',
        headers: { Authorization: `Bearer ${localStorage.getItem('adminToken')}` },
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load career users');
    setUsers(data.data.users);
  }, []);

  useEffect(() => {
    (async () => {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        router.push('/auth/signin');
        return;
      }
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/session`, {
          credentials: 'include',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          router.push('/auth/signin');
          return;
        }
        const session = await res.json();
        const ok = canManageCareers(session.data.admin);
        setAllowed(ok);
        if (ok) await load();
      } catch {
        setError('Failed to load career users');
      } finally {
        setLoading(false);
      }
    })();
  }, [load, router]);

  if (loading) {
    return (
      <SidebarLayout>
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-red-600" />
        </div>
      </SidebarLayout>
    );
  }

  if (!allowed) {
    return (
      <SidebarLayout>
        <ForbiddenPanel permission="manage_careers" />
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="space-y-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Career users</h1>
          <p className="mt-1 text-sm text-gray-500">Open a person to see their full career profile, projects, and applications.</p>
        </div>
        <div className="rounded-lg bg-white shadow">
          <div className="flex gap-2 border-b p-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or headline"
              className="w-full max-w-sm rounded border border-gray-200 px-3 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={() => load(search).catch(() => setError('Search failed'))}
              className="rounded border px-3 py-1.5 text-sm"
            >
              Search
            </button>
          </div>
          {error && <p className="px-3 pt-3 text-sm text-red-600">{error}</p>}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2">Person</th>
                  <th className="px-3 py-2">Headline</th>
                  <th className="px-3 py-2">Location</th>
                  <th className="px-3 py-2">Projects</th>
                  <th className="px-3 py-2">Profile</th>
                  <th className="px-3 py-2">Last seen</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {users.map((row) => (
                  <tr key={row.userId} className="hover:bg-gray-50">
                    <td className="px-3 py-2">
                      <Link href={`/career/users/${row.userId}`} className="font-medium text-blue-600">
                        {row.name || 'Unnamed'}
                      </Link>
                      <p className="text-xs text-gray-500">{row.email}</p>
                    </td>
                    <td className="px-3 py-2">{row.headline || '—'}</td>
                    <td className="px-3 py-2">{row.location || '—'}</td>
                    <td className="px-3 py-2">{row.projectCount}</td>
                    <td className="px-3 py-2">{row.profileComplete ? 'Complete' : 'Incomplete'}</td>
                    <td className="px-3 py-2">
                      {row.lastSeenAt ? new Date(row.lastSeenAt).toLocaleString('en-IN') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && <p className="p-8 text-center text-gray-500">No career users yet</p>}
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}
