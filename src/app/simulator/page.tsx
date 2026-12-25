'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { canManageUsers } from '@/lib/admin-permissions';

export default function SimulatorIndexPage() {
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        router.replace('/auth/signin');
        return;
      }
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/session`, {
          credentials: 'include',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          router.replace('/auth/signin');
          return;
        }
        const session = await res.json();
        router.replace(canManageUsers(session.data.admin) ? '/simulator/customers' : '/simulator/prices');
      } catch {
        router.replace('/auth/signin');
      }
    })();
  }, [router]);

  return null;
}
