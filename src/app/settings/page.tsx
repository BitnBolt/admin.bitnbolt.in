'use client';

export const dynamic = 'force-dynamic';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import SidebarLayout from '../sidebar-layout';
import { canManageSettings } from '@/lib/admin-permissions';
import ForbiddenPanel from '@/components/ForbiddenPanel';

type AdminSession = {
  id: string;
  email: string;
  admin_name: string;
  role: string;
  permissions: string[];
};

type PlatformSettings = {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  cashfreeMode: 'env' | 'sandbox' | 'production';
  onlinePaymentEnabled: boolean;
  codEnabled: boolean;
  guestCheckoutEnabled: boolean;
  vendorSignupEnabled: boolean;
  envCashfreeMode: 'sandbox' | 'production';
  effectiveCashfreeMode: 'sandbox' | 'production';
  updatedAt?: string;
  updatedByName?: string;
};

type EnvHints = {
  cashfreeConfigured: boolean;
  cashfreeEnvVar: string;
  appUrl: string | null;
  webhookPath: string;
};

const defaultSettings: PlatformSettings = {
  maintenanceMode: false,
  maintenanceMessage: 'BitnBolt is temporarily down for maintenance. Please check back soon.',
  cashfreeMode: 'env',
  onlinePaymentEnabled: true,
  codEnabled: true,
  guestCheckoutEnabled: true,
  vendorSignupEnabled: true,
  envCashfreeMode: 'sandbox',
  effectiveCashfreeMode: 'sandbox',
};

export default function SettingsPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [settings, setSettings] = useState<PlatformSettings>(defaultSettings);
  const [envHints, setEnvHints] = useState<EnvHints | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const canManage = useMemo(() => canManageSettings(admin), [admin]);

  useEffect(() => {
    const checkSession = async () => {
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
    };
    checkSession();
  }, [router]);

  const fetchSettings = useCallback(async () => {
    if (!canManage) return;
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/settings`, {
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to load settings');
      setSettings({ ...defaultSettings, ...data.settings });
      setEnvHints(data.envHints || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    if (admin && canManage) fetchSettings();
    else if (admin && !canManage) setLoading(false);
  }, [admin, canManage, fetchSettings]);

  const saveSettings = async () => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/settings`, {
        method: 'PUT',
        credentials: 'include',
                    headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          maintenanceMode: settings.maintenanceMode,
          maintenanceMessage: settings.maintenanceMessage,
          cashfreeMode: settings.cashfreeMode,
          onlinePaymentEnabled: settings.onlinePaymentEnabled,
          codEnabled: settings.codEnabled,
          guestCheckoutEnabled: settings.guestCheckoutEnabled,
          vendorSignupEnabled: settings.vendorSignupEnabled,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Failed to save settings');
      setSettings({ ...defaultSettings, ...data.settings });
      setMessage('Settings saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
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
        <ForbiddenPanel permission="manage_settings" />
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-900">System Settings</h1>
        <p className="text-sm text-gray-500 mt-1">
          Live feature flags for storefront checkout, Cashfree mode, and maintenance.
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

      {loading ? (
        <div className="text-gray-500">Loading settings...</div>
      ) : (
        <>
          <section className="bg-white rounded-lg shadow border border-gray-200 p-4 space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Maintenance</h2>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="mt-1"
                checked={settings.maintenanceMode}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, maintenanceMode: e.target.checked }))
                }
              />
              <span>
                <span className="font-medium text-gray-900">Enable maintenance mode</span>
                <span className="block text-sm text-gray-500">
                  Replaces the customer storefront with a maintenance message. Admin/vendor apps stay
                  available.
                </span>
              </span>
            </label>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
              <textarea
                value={settings.maintenanceMessage}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, maintenanceMessage: e.target.value }))
                }
                rows={3}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </section>

          <section className="bg-white rounded-lg shadow border border-gray-200 p-4 space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Payments</h2>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cashfree mode</label>
              <select
                value={settings.cashfreeMode}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    cashfreeMode: e.target.value as PlatformSettings['cashfreeMode'],
                  }))
                }
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              >
                <option value="env">Follow env (`CASHFREE_ENV`)</option>
                <option value="sandbox">Force sandbox</option>
                <option value="production">Force production</option>
              </select>
              <p className="text-xs text-gray-500 mt-1">
                Env now: <strong>{settings.envCashfreeMode}</strong> · Effective:{' '}
                <strong>{settings.effectiveCashfreeMode}</strong>
                {settings.cashfreeMode === 'env' ? '' : ' (admin override)'}
              </p>
            </div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.onlinePaymentEnabled}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, onlinePaymentEnabled: e.target.checked }))
                }
              />
              <span className="text-sm text-gray-800">Online payment (Cashfree)</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.codEnabled}
                onChange={(e) => setSettings((s) => ({ ...s, codEnabled: e.target.checked }))}
              />
              <span className="text-sm text-gray-800">Cash on delivery</span>
            </label>
          </section>

          <section className="bg-white rounded-lg shadow border border-gray-200 p-4 space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Storefront &amp; vendors</h2>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.guestCheckoutEnabled}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, guestCheckoutEnabled: e.target.checked }))
                }
              />
              <span className="text-sm text-gray-800">Guest checkout</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.vendorSignupEnabled}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, vendorSignupEnabled: e.target.checked }))
                }
              />
              <span className="text-sm text-gray-800">Vendor signup</span>
            </label>
          </section>

          <section className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-900 space-y-1">
            <p className="font-semibold">Environment (read-only)</p>
            <p>
              Cashfree credentials:{' '}
              {envHints?.cashfreeConfigured ? 'configured' : 'missing client id/secret'}
            </p>
            <p>
              `CASHFREE_ENV`: {envHints?.cashfreeEnvVar || '—'}
            </p>
            <p>App URL: {envHints?.appUrl || '—'}</p>
            <p>
              Webhook: <code className="text-xs">{envHints?.webhookPath}</code>
            </p>
            {settings.updatedAt && (
              <p className="text-blue-800/80 pt-1">
                Last saved {new Date(settings.updatedAt).toLocaleString()}
                {settings.updatedByName ? ` by ${settings.updatedByName}` : ''}
              </p>
            )}
          </section>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={saveSettings}
              disabled={saving}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save settings'}
            </button>
            <button
              type="button"
              onClick={fetchSettings}
              disabled={loading || saving}
              className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
            >
              Reset
            </button>
          </div>
        </>
      )}
    </div>
    </SidebarLayout>
  );
}
