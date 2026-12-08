'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SettingsPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      router.push('/auth/signin');
      return;
    }

    (async () => {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/session`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          localStorage.removeItem('adminToken');
          router.push('/auth/signin');
          return;
        }
        setReady(true);
      } catch {
        localStorage.removeItem('adminToken');
        router.push('/auth/signin');
      }
    })();
  }, [router]);

  if (!ready) {
    return (
      <div className="p-8">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">System Settings</h1>
      <div className="max-w-2xl space-y-6">
        <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
          <h2 className="text-lg font-semibold mb-4">Cashfree Configuration</h2>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-blue-800 text-sm leading-relaxed">
              <strong>Note:</strong> Cashfree is configured with environment variables on the main
              storefront (<code className="text-xs">bitnbolt.in</code>).
              <br />
              Required: <code className="text-xs">CASHFREE_CLIENT_ID</code>,{' '}
              <code className="text-xs">CASHFREE_CLIENT_SECRET</code>,{' '}
              <code className="text-xs">CASHFREE_ENV</code> (
              <code className="text-xs">sandbox</code> or <code className="text-xs">production</code>
              ), <code className="text-xs">NEXT_PUBLIC_CASHFREE_MODE</code>, and{' '}
              <code className="text-xs">NEXT_PUBLIC_APP_URL=https://bitnbolt.in</code>.
              <br />
              Optional: <code className="text-xs">CASHFREE_WEBHOOK_SECRET</code> (falls back to client
              secret).
              <br />
              Webhook endpoint:{' '}
              <code className="text-xs">https://bitnbolt.in/api/payment/webhook/cashfree</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
