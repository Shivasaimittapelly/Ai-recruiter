'use client';

import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Label } from '@/components/ui/Label';
import { Switch } from '@/components/ui/Switch';
import { User, Bell, Shield, Key, Palette, Cpu, Save, Loader2, AlertCircle, Monitor } from 'lucide-react';
import { clsx } from 'clsx';

interface MeUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: string;
  status: string;
  createdAt: string;
  company: { id: string; name: string; slug: string } | null;
}

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Administrator',
  ADMIN: 'Administrator',
  MANAGER: 'Manager',
  RECRUITER: 'Recruiter',
};

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('general');
  const [saving, setSaving] = useState(false);
  const [me, setMe] = useState<MeUser | null>(null);
  const [loadingMe, setLoadingMe] = useState(true);
  const [meError, setMeError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [notifications, setNotifications] = useState({
    email: true,
    push: true,
    interviews: true,
    matches: true,
    weeklyDigest: false,
  });
  const [security, setSecurity] = useState({
    twoFactor: false,
    sessionTimeout: '30',
    passwordExpiry: '90',
  });

  const tabs = [
    { id: 'general', label: 'General', icon: User },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'advanced', label: 'Advanced', icon: Cpu },
  ];

  // Load real user profile
  useEffect(() => {
    const fetchMe = async () => {
      try {
        const res = await fetch('/api/auth/me', { credentials: 'include' });
        if (!res.ok) {
          if (res.status === 401) {
            window.location.href = '/login';
            return;
          }
          throw new Error(`Failed to load profile (${res.status})`);
        }
        const data = await res.json();
        setMe(data.user || null);
      } catch (err) {
        setMeError(err instanceof Error ? err.message : 'Could not load profile');
      } finally {
        setLoadingMe(false);
      }
    };
    fetchMe();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 600));
    setSaving(false);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Manage your account and platform preferences</p>
          </div>
          <Button onClick={handleSave} disabled={saving}>
            <Save className="w-4 h-4 mr-1" />
            {saving ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : 'Save Changes'}
          </Button>
        </div>

        {/* Tabs Navigation */}
        <Card variant="default" padding="none" className="overflow-hidden">
          <div className="border-b border-gray-200 dark:border-gray-700">
            <nav className="flex overflow-x-auto" aria-label="Settings tabs">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={clsx(
                    'flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap',
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:border-gray-300 dark:hover:border-gray-600'
                  )}
                  role="tab"
                  aria-selected={activeTab === tab.id}
                >
                  <tab.icon className="w-4 h-4" aria-hidden="true" />
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Tab Panels */}
          <div className="p-6">
            {/* General Tab - real profile from /api/auth/me */}
            {activeTab === 'general' && (
              <div className="space-y-6 max-w-2xl">
                {loadingMe && (
                  <div className="flex items-center justify-center py-12 text-gray-500 dark:text-gray-400">
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    Loading profile...
                  </div>
                )}
                {!loadingMe && meError && (
                  <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
                    <AlertCircle className="w-5 h-5" />
                    <span>{meError}</span>
                    <button
                      onClick={() => window.location.reload()}
                      className="ml-auto text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Try again
                    </button>
                  </div>
                )}
                {!loadingMe && !meError && me && (
                  <>
                    <div>
                      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Profile Information</h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="firstName">First Name</Label>
                          <Input id="firstName" defaultValue={me.firstName} />
                        </div>
                        <div>
                          <Label htmlFor="lastName">Last Name</Label>
                          <Input id="lastName" defaultValue={me.lastName} />
                        </div>
                        <div>
                          <Label htmlFor="email">Email Address</Label>
                          <Input id="email" type="email" defaultValue={me.email} />
                        </div>
                        <div>
                          <Label htmlFor="phone">Phone Number</Label>
                          <Input id="phone" defaultValue={me.phone || ''} />
                        </div>
                        <div className="md:col-span-2">
                          <Label htmlFor="company">Company</Label>
                          <Input id="company" defaultValue={me.company?.name || ''} />
                        </div>
                        <div className="md:col-span-2">
                          <Label htmlFor="role">Role</Label>
                          <Input id="role" defaultValue={ROLE_LABELS[me.role] || me.role} />
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Account Details</h2>
                      <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <dt className="text-gray-500 dark:text-gray-400">Account Status</dt>
                          <dd className="mt-1">
                            <Badge variant={me.status === 'ACTIVE' ? 'success' : 'warning'} size="sm">{me.status}</Badge>
                          </dd>
                        </div>
                        <div>
                          <dt className="text-gray-500 dark:text-gray-400">Member Since</dt>
                          <dd className="font-medium text-gray-900 dark:text-white mt-1">
                            {new Date(me.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </>
                )}
                {!loadingMe && !meError && !me && (
                  <div className="py-8 text-center text-gray-500 dark:text-gray-400">
                    Profile information is unavailable.
                  </div>
                )}
              </div>
            )}

            {/* Notifications Tab */}
            {activeTab === 'notifications' && (
              <div className="space-y-6 max-w-2xl">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Email Notifications</h2>
                  <div className="space-y-4">
                    {[
                      { key: 'email', label: 'Email Notifications', description: 'Receive email notifications for important events' },
                      { key: 'interviews', label: 'Interview Updates', description: 'Get notified about interview scheduling and changes' },
                      { key: 'matches', label: 'AI Match Results', description: 'Receive alerts when new high-score matches are found' },
                      { key: 'weeklyDigest', label: 'Weekly Digest', description: 'Get a weekly summary of recruiting activity' },
                    ].map((item) => (
                      <div key={item.key} className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">{item.label}</p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">{item.description}</p>
                        </div>
                        <Switch
                          checked={notifications[item.key as keyof typeof notifications]}
                          onChange={(e) => setNotifications((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Push Notifications</h2>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">Push Notifications</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">Receive browser push notifications</p>
                      </div>
                      <Switch
                        checked={notifications.push}
                        onChange={(e) => setNotifications((prev) => ({ ...prev, push: e.target.checked }))}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Security Tab */}
            {activeTab === 'security' && (
              <div className="space-y-6 max-w-2xl">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Two-Factor Authentication</h2>
                  <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">Two-Factor Authentication (2FA)</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Add an extra layer of security to your account</p>
                    </div>
                    <Switch
                      checked={security.twoFactor}
                      onChange={(e) => setSecurity((prev) => ({ ...prev, twoFactor: e.target.checked }))}
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Password Security</h2>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="passwordExpiry">Password Expiry (days)</Label>
                      <Select
                        id="passwordExpiry"
                        label=""
                        options={[
                          { value: '30', label: '30 days' },
                          { value: '60', label: '60 days' },
                          { value: '90', label: '90 days' },
                          { value: '180', label: '180 days' },
                          { value: '365', label: '365 days' },
                        ]}
                        value={security.passwordExpiry}
                        onChange={(e) => setSecurity((prev) => ({ ...prev, passwordExpiry: e.target.value }))}
                        placeholder="Select expiry period"
                      />
                    </div>
                    <div>
                      <Label htmlFor="sessionTimeout">Session Timeout (minutes)</Label>
                      <Select
                        id="sessionTimeout"
                        label=""
                        options={[
                          { value: '15', label: '15 minutes' },
                          { value: '30', label: '30 minutes' },
                          { value: '60', label: '1 hour' },
                          { value: '120', label: '2 hours' },
                          { value: '480', label: '8 hours' },
                        ]}
                        value={security.sessionTimeout}
                        onChange={(e) => setSecurity((prev) => ({ ...prev, sessionTimeout: e.target.value }))}
                        placeholder="Select timeout"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Change Password</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="currentPassword">Current Password</Label>
                      <Input id="currentPassword" type="password" placeholder="Enter current password" />
                    </div>
                    <div>
                      <Label htmlFor="newPassword">New Password</Label>
                      <Input id="newPassword" type="password" placeholder="Enter new password" />
                    </div>
                    <div className="md:col-span-2">
                      <Label htmlFor="confirmPassword">Confirm New Password</Label>
                      <Input id="confirmPassword" type="password" placeholder="Confirm new password" />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">This Device</h2>
                  <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                        <Monitor className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">You are signed in on this device</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">Sessions expire automatically after inactivity</p>
                      </div>
                    </div>
                    <Badge variant="success" size="sm">Current</Badge>
                  </div>
                </div>
              </div>
            )}

            {/* Appearance Tab */}
            {activeTab === 'appearance' && (
              <div className="space-y-6 max-w-2xl">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Theme</h2>
                  <div className="grid grid-cols-3 gap-4">
                    {[
                      { value: 'light', label: 'Light', icon: '☀️' },
                      { value: 'dark', label: 'Dark', icon: '🌙' },
                      { value: 'system', label: 'System', icon: '💻' },
                    ].map((theme) => (
                      <button
                        key={theme.value}
                        onClick={() => setDarkMode(theme.value === 'dark')}
                        className={clsx(
                          'p-4 border-2 rounded-lg transition-all text-left',
                          darkMode === (theme.value === 'dark') && theme.value !== 'system'
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                            : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                        )}
                      >
                        <p className="text-2xl">{theme.icon}</p>
                        <p className="font-medium text-gray-900 dark:text-white mt-1">{theme.label}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Advanced Tab */}
            {activeTab === 'advanced' && (
              <div className="space-y-6 max-w-2xl">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">System Information</h2>
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <dt className="text-gray-500 dark:text-gray-400">Platform</dt>
                    <dd className="font-medium text-gray-900 dark:text-white">AI Recruiter</dd>
                    <dt className="text-gray-500 dark:text-gray-400">Database</dt>
                    <dd className="font-medium text-gray-900 dark:text-white">PostgreSQL (Supabase)</dd>
                    <dt className="text-gray-500 dark:text-gray-400">AI Matching</dt>
                    <dd className="font-medium text-gray-900 dark:text-white">Enabled</dd>
                  </dl>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
}
