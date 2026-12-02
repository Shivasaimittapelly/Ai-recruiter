'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/Card';
import { Label } from '@/components/ui/Label';
import { Switch } from '@/components/ui/Switch';
import { Plus, Search, Filter, Download, Upload, User, Bell, Shield, Key, Palette, Globe, Database, Cpu, Zap, Mail, Save, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('general');
  const [saving, setSaving] = useState(false);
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
    { id: 'integrations', label: 'Integrations', icon: Zap },
    { id: 'advanced', label: 'Advanced', icon: Cpu },
  ];

  const handleSave = async () => {
    setSaving(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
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
            {/* General Tab */}
            {activeTab === 'general' && (
              <div className="space-y-6 max-w-2xl">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Profile Information</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="firstName">First Name</Label>
                      <Input id="firstName" defaultValue="John" />
                    </div>
                    <div>
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input id="lastName" defaultValue="Doe" />
                    </div>
                    <div>
                      <Label htmlFor="email">Email Address</Label>
                      <Input id="email" type="email" defaultValue="john.doe@company.com" />
                    </div>
                    <div>
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input id="phone" defaultValue="+1 (555) 123-4567" />
                    </div>
                    <div className="md:col-span-2">
                      <Label htmlFor="company">Company</Label>
                      <Input id="company" defaultValue="AI Recruiter Inc." />
                    </div>
                    <div className="md:col-span-2">
                      <Label htmlFor="role">Role</Label>
                      <Select
                        id="role"
                        label=""
                        options={[
                          { value: 'admin', label: 'Administrator' },
                          { value: 'recruiter', label: 'Recruiter' },
                          { value: 'hiring_manager', label: 'Hiring Manager' },
                          { value: 'viewer', label: 'Viewer' },
                        ]}
                        value="admin"
                        onChange={() => {}}
                        placeholder="Select role"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Company Settings</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="companyName">Company Name</Label>
                      <Input id="companyName" defaultValue="AI Recruiter Inc." />
                    </div>
                    <div>
                      <Label htmlFor="companyDomain">Company Domain</Label>
                      <Input id="companyDomain" defaultValue="airecruiter.com" />
                    </div>
                    <div>
                      <Label htmlFor="timezone">Timezone</Label>
                      <Select
                        id="timezone"
                        label=""
                        options={[
                          { value: 'UTC', label: 'UTC' },
                          { value: 'America/New_York', label: 'Eastern Time (ET)' },
                          { value: 'America/Chicago', label: 'Central Time (CT)' },
                          { value: 'America/Denver', label: 'Mountain Time (MT)' },
                          { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
                          { value: 'Europe/London', label: 'London (GMT/BST)' },
                          { value: 'Europe/Paris', label: 'Paris (CET/CEST)' },
                          { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
                        ]}
                        value="America/Los_Angeles"
                        onChange={() => {}}
                        placeholder="Select timezone"
                      />
                    </div>
                    <div>
                      <Label htmlFor="currency">Default Currency</Label>
                      <Select
                        id="currency"
                        label=""
                        options={[
                          { value: 'USD', label: 'USD - US Dollar' },
                          { value: 'EUR', label: 'EUR - Euro' },
                          { value: 'GBP', label: 'GBP - British Pound' },
                          { value: 'CAD', label: 'CAD - Canadian Dollar' },
                          { value: 'AUD', label: 'AUD - Australian Dollar' },
                        ]}
                        value="USD"
                        onChange={() => {}}
                        placeholder="Select currency"
                      />
                    </div>
                  </div>
                </div>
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
                          onChange={(checked) => setNotifications(prev => ({ ...prev, [item.key]: checked }))}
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
                        onChange={(e) => setNotifications(prev => ({ ...prev, push: e.target.checked }))}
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
                      onChange={(e) => setSecurity(prev => ({ ...prev, twoFactor: e.target.checked }))}
                    />
                  </div>
                  {!security.twoFactor && (
                    <Button variant="secondary" className="mt-4">
                      <Key className="w-4 h-4 mr-1" />
                      Enable 2FA
                    </Button>
                  )}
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
                        onChange={(e) => setSecurity(prev => ({ ...prev, passwordExpiry: e.target.value }))}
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
                        onChange={(e) => setSecurity(prev => ({ ...prev, sessionTimeout: e.target.value }))}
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
                  <Button variant="outline" className="mt-4">
                    <Key className="w-4 h-4 mr-1" />
                    Update Password
                  </Button>
                </div>

                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Active Sessions</h2>
                  <div className="space-y-3">
                    {[
                      { device: 'Chrome on macOS', location: 'San Francisco, CA', current: true, lastActive: 'Now' },
                      { device: 'Safari on iPhone', location: 'San Francisco, CA', current: false, lastActive: '2 hours ago' },
                      { device: 'Firefox on Windows', location: 'New York, NY', current: false, lastActive: '1 day ago' },
                    ].map((session, idx) => (
                      <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                            <Cpu className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">{session.device}</p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{session.location} • {session.lastActive}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {session.current && (
                            <Badge variant="success" size="sm">Current</Badge>
                          )}
                          {!session.current && (
                            <Button variant="ghost" size="sm">Revoke</Button>
                          )}
                        </div>
                      </div>
                    ))}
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

                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Density</h2>
                  <div className="grid grid-cols-3 gap-4">
                    {['comfortable', 'compact', 'spacious'].map((density) => (
                      <button
                        key={density}
                        className="p-4 border-2 border-gray-200 dark:border-gray-700 rounded-lg transition-all text-left hover:border-gray-300 dark:hover:border-gray-600"
                      >
                        <p className="font-medium text-gray-900 dark:text-white capitalize">{density}</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                          {density === 'comfortable' && 'Default spacing'}
                          {density === 'compact' && 'Tighter spacing for more content'}
                          {density === 'spacious' && 'More breathing room'}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Language</h2>
                  <Select
                    label="Interface Language"
                    options={[
                      { value: 'en', label: 'English' },
                      { value: 'es', label: 'Spanish' },
                      { value: 'fr', label: 'French' },
                      { value: 'de', label: 'German' },
                      { value: 'ja', label: 'Japanese' },
                      { value: 'zh', label: 'Chinese' },
                    ]}
                    value="en"
                    onChange={() => {}}
                    placeholder="Select language"
                    className="w-64"
                  />
                </div>
              </div>
            )}

            {/* Integrations Tab */}
            {activeTab === 'integrations' && (
              <div className="space-y-6 max-w-2xl">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Connected Integrations</h2>
                  <div className="space-y-3">
                    {[
                      { name: 'LinkedIn Recruiter', status: 'connected', icon: 'in', color: 'bg-blue-600' },
                      { name: 'GitHub', status: 'connected', icon: '⌘', color: 'bg-gray-800' },
                      { name: 'Slack', status: 'disconnected', icon: '#', color: 'bg-purple-600' },
                      { name: 'Google Calendar', status: 'connected', icon: 'G', color: 'bg-green-600' },
                      { name: 'Zoom', status: 'disconnected', icon: 'Z', color: 'bg-blue-600' },
                      { name: 'Microsoft Teams', status: 'disconnected', icon: 'T', color: 'bg-purple-600' },
                    ].map((integration, idx) => (
                      <div key={idx} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className={clsx('w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold', integration.color)}>
                            {integration.icon}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">{integration.name}</p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              {integration.status === 'connected' ? 'Connected' : 'Not connected'}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant={integration.status === 'connected' ? 'outline' : 'secondary'}
                          size="sm"
                        >
                          {integration.status === 'connected' ? 'Disconnect' : 'Connect'}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">API Keys</h2>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">OpenAI API</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">Used for AI matching and generation</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">sk-********1234</span>
                        <Button variant="ghost" size="sm">Rotate</Button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">Anthropic API</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">Used for advanced AI reasoning</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">sk-ant-****5678</span>
                        <Button variant="ghost" size="sm">Rotate</Button>
                      </div>
                    </div>
                    <Button variant="outline" size="sm">
                      <Plus className="w-4 h-4 mr-1" />
                      Add New API Key
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Advanced Tab */}
            {activeTab === 'advanced' && (
              <div className="space-y-6 max-w-2xl">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Data Management</h2>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">Export All Data</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">Download a complete backup of your data</p>
                      </div>
                      <Button variant="outline">
                        <Download className="w-4 h-4 mr-1" />
                        Export
                      </Button>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">Import Data</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">Restore from a previous backup</p>
                      </div>
                      <Button variant="outline">
                        <Upload className="w-4 h-4 mr-1" />
                        Import
                      </Button>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                      <div>
                        <p className="font-medium text-red-900 dark:text-red-200">Delete Account</p>
                        <p className="text-sm text-red-700 dark:text-red-400">Permanently delete your account and all data</p>
                      </div>
                      <Button variant="destructive">Delete Account</Button>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">System Information</h2>
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <dt className="text-gray-500 dark:text-gray-400">Version</dt>
                    <dd className="font-medium text-gray-900 dark:text-white">1.0.0</dd>
                    <dt className="text-gray-500 dark:text-gray-400">Environment</dt>
                    <dd className="font-medium text-gray-900 dark:text-white">Production</dd>
                    <dt className="text-gray-500 dark:text-gray-400">Database</dt>
                    <dd className="font-medium text-gray-900 dark:text-white">PostgreSQL (Supabase)</dd>
                    <dt className="text-gray-500 dark:text-gray-400">Cache</dt>
                    <dd className="font-medium text-gray-900 dark:text-white">Redis (Upstash)</dd>
                    <dt className="text-gray-500 dark:text-gray-400">Queue</dt>
                    <dd className="font-medium text-gray-900 dark:text-white">BullMQ</dd>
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