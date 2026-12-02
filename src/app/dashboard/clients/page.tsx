'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Plus, Search, Filter, Download, Building2, Users, User, Briefcase, DollarSign, TrendingUp, MoreVertical, Eye, Edit, Trash2, Mail, Phone, MapPin, Calendar, Activity } from 'lucide-react';
import { clsx } from 'clsx';

interface Client {
  id: string;
  name: string;
  companyName: string;
  industry: string;
  size: 'STARTUP' | 'SME' | 'ENTERPRISE';
  status: 'ACTIVE' | 'INACTIVE' | 'PROSPECT' | 'ARCHIVED';
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  location: string;
  openJobs: number;
  totalPlacements: number;
  revenue: number;
  currency: string;
  contractStart: string;
  contractEnd?: string;
  tags: string[];
}

const mockClients: Client[] = [
  {
    id: '1',
    name: 'TechCorp Inc.',
    companyName: 'TechCorp Inc.',
    industry: 'Technology - SaaS',
    size: 'ENTERPRISE',
    status: 'ACTIVE',
    contactPerson: 'Robert Johnson',
    contactEmail: 'robert.johnson@techcorp.com',
    contactPhone: '+1 (415) 555-0100',
    location: 'San Francisco, CA',
    openJobs: 3,
    totalPlacements: 12,
    revenue: 245000,
    currency: 'USD',
    contractStart: '2023-06-15',
    contractEnd: '2024-06-15',
    tags: ['Strategic', 'High Volume', 'Tech'],
  },
  {
    id: '2',
    name: 'StartupXYZ',
    companyName: 'StartupXYZ',
    industry: 'FinTech',
    size: 'STARTUP',
    status: 'ACTIVE',
    contactPerson: 'Maria Garcia',
    contactEmail: 'maria.garcia@startupxyz.com',
    contactPhone: '+1 (512) 555-0200',
    location: 'Austin, TX',
    openJobs: 5,
    totalPlacements: 8,
    revenue: 180000,
    currency: 'USD',
    contractStart: '2023-09-01',
    contractEnd: '2024-09-01',
    tags: ['Growth', 'FinTech', 'Series B'],
  },
  {
    id: '3',
    name: 'CloudScale',
    companyName: 'CloudScale',
    industry: 'Cloud Infrastructure',
    size: 'SME',
    status: 'ACTIVE',
    contactPerson: 'David Kim',
    contactEmail: 'david.kim@cloudscale.io',
    contactPhone: '+1 (312) 555-0300',
    location: 'Chicago, IL',
    openJobs: 2,
    totalPlacements: 5,
    revenue: 95000,
    currency: 'USD',
    contractStart: '2024-01-10',
    contractEnd: '2025-01-10',
    tags: ['Cloud', 'DevOps', 'Infrastructure'],
  },
  {
    id: '4',
    name: 'FrontendLabs',
    companyName: 'FrontendLabs',
    industry: 'Digital Agency',
    size: 'SME',
    status: 'ACTIVE',
    contactPerson: 'Amanda Lee',
    contactEmail: 'amanda.lee@frontendlabs.co',
    contactPhone: '+1 (617) 555-0400',
    location: 'Boston, MA',
    openJobs: 4,
    totalPlacements: 15,
    revenue: 310000,
    currency: 'USD',
    contractStart: '2023-03-20',
    contractEnd: '2024-03-20',
    tags: ['Agency', 'Frontend', 'React/Vue'],
  },
  {
    id: '5',
    name: 'AI Innovations',
    companyName: 'AI Innovations',
    industry: 'Artificial Intelligence',
    size: 'STARTUP',
    status: 'PROSPECT',
    contactPerson: 'Dr. James Park',
    contactEmail: 'james.park@ai-innovations.ai',
    contactPhone: '+1 (415) 555-0500',
    location: 'San Francisco, CA',
    openJobs: 2,
    totalPlacements: 0,
    revenue: 0,
    currency: 'USD',
    contractStart: '2024-02-01',
    tags: ['AI/ML', 'Series A', 'R&D'],
  },
  {
    id: '6',
    name: 'ProductHub',
    companyName: 'ProductHub',
    industry: 'Product Management Tools',
    size: 'SME',
    status: 'INACTIVE',
    contactPerson: 'Sarah Mitchell',
    contactEmail: 'sarah.mitchell@producthub.com',
    contactPhone: '+1 (212) 555-0600',
    location: 'New York, NY',
    openJobs: 0,
    totalPlacements: 7,
    revenue: 145000,
    currency: 'USD',
    contractStart: '2022-11-01',
    contractEnd: '2023-11-01',
    tags: ['Product', 'SaaS', 'B2B'],
  },
];

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'PROSPECT', label: 'Prospect' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const sizeOptions = [
  { value: '', label: 'All Sizes' },
  { value: 'STARTUP', label: 'Startup' },
  { value: 'SME', label: 'SME' },
  { value: 'ENTERPRISE', label: 'Enterprise' },
];

const statusColors = {
  ACTIVE: 'success',
  INACTIVE: 'default',
  PROSPECT: 'warning',
  ARCHIVED: 'danger',
} as const;

const sizeColors = {
  STARTUP: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
  SME: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
  ENTERPRISE: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
} as const;

export default function ClientsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sizeFilter, setSizeFilter] = useState('');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const filteredClients = mockClients
    .filter((client) => {
      const matchesSearch = client.name.toLowerCase().includes(search.toLowerCase()) ||
        client.companyName.toLowerCase().includes(search.toLowerCase()) ||
        client.industry.toLowerCase().includes(search.toLowerCase()) ||
        client.contactPerson.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || client.status === statusFilter;
      const matchesSize = !sizeFilter || client.size === sizeFilter;
      return matchesSearch && matchesStatus && matchesSize;
    });

  const columns = [
    {
      key: 'client',
      header: 'Client',
      render: (client: Client) => (
        <div className="cursor-pointer" onClick={() => { setSelectedClient(client); setShowDetail(true); }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="font-medium text-gray-900 dark:text-white">{client.name}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{client.industry}</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (client: Client) => (
        <div className="text-sm">
          <p className="font-medium text-gray-900 dark:text-white">{client.contactPerson}</p>
          <p className="text-gray-500 dark:text-gray-400 flex items-center gap-1">
            <Mail className="w-3.5 h-3.5" />
            {client.contactEmail}
          </p>
          <p className="text-gray-500 dark:text-gray-400 flex items-center gap-1">
            <Phone className="w-3.5 h-3.5" />
            {client.contactPhone}
          </p>
        </div>
      ),
    },
    {
      key: 'size',
      header: 'Size',
      render: (client: Client) => (
        <Badge variant="outline" size="sm" className={sizeColors[client.size]}>
          {client.size}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (client: Client) => (
        <Badge
          variant={statusColors[client.status] as any}
          dot
          size="sm"
        >
          {client.status}
        </Badge>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (client: Client) => (
        <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          <MapPin className="w-3.5 h-3.5" />
          {client.location}
        </div>
      ),
    },
    {
      key: 'jobs',
      header: 'Open Jobs',
      render: (client: Client) => (
        <div className="text-center">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{client.openJobs}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">open</p>
        </div>
      ),
    },
    {
      key: 'placements',
      header: 'Placements',
      render: (client: Client) => (
        <div className="flex items-center gap-2 text-center">
          <div>
            <p className="text-xl font-bold text-gray-900 dark:text-white">{client.totalPlacements}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">total</p>
          </div>
          <div className="border-l border-gray-200 dark:border-gray-700 pl-3">
            <p className="text-xl font-bold text-green-600 dark:text-green-400">
              {client.currency} {client.revenue.toLocaleString()}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">revenue</p>
          </div>
        </div>
      ),
    },
    {
      key: 'contract',
      header: 'Contract',
      render: (client: Client) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          <p className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            Started: {new Date(client.contractStart).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
          </p>
          {client.contractEnd && (
            <p className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              Ends: {new Date(client.contractEnd).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (client: Client) => (
        <div className="flex items-center gap-1">
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="View" onClick={() => { setSelectedClient(client); setShowDetail(true); }}>
            <Eye className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Edit">
            <Edit className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Email">
            <Mail className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Delete">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const activeClients = mockClients.filter(c => c.status === 'ACTIVE').length;
  const totalRevenue = mockClients.reduce((sum, c) => sum + c.revenue, 0);
  const totalPlacements = mockClients.reduce((sum, c) => sum + c.totalPlacements, 0);
  const totalOpenJobs = mockClients.reduce((sum, c) => sum + c.openJobs, 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Clients</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Manage client relationships and contracts</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline">
              <Download className="w-4 h-4 mr-1" />
              Export
            </Button>
            <Button>
              <Plus className="w-4 h-4 mr-1" />
              Add Client
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Active Clients</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{activeClients}</p>
              </div>
              <Building2 className="w-8 h-8 text-blue-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Total Revenue</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">$${(totalRevenue / 1000).toFixed(0)}k</p>
              </div>
              <DollarSign className="w-8 h-8 text-green-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Total Placements</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalPlacements}</p>
              </div>
              <Users className="w-8 h-8 text-emerald-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Open Jobs</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalOpenJobs}</p>
              </div>
              <Briefcase className="w-8 h-8 text-orange-600" />
            </div>
          </Card>
        </div>

        {/* Search & Filters */}
        <Card variant="default" padding="md">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="search"
                placeholder="Search clients..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <Select
                label="Status"
                options={statusOptions}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                placeholder="All Statuses"
                className="w-40"
              />
              <Select
                label="Size"
                options={sizeOptions}
                value={sizeFilter}
                onChange={(e) => setSizeFilter(e.target.value)}
                placeholder="All Sizes"
                className="w-40"
              />
            </div>
          </div>
        </Card>

        {/* Clients Table */}
        <Card variant="default" padding="none" className="overflow-hidden">
          <Table
            columns={columns}
            data={filteredClients}
            keyExtractor={(c) => c.id}
            emptyMessage="No clients found matching your criteria"
            hoverable
            striped
          />
        </Card>

        {/* Client Detail Modal */}
        {showDetail && selectedClient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">{selectedClient.name}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{selectedClient.industry} • {selectedClient.size}</p>
                </div>
                <button onClick={() => { setShowDetail(false); setSelectedClient(null); }} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="overflow-y-auto p-6 space-y-6">
                {/* Contact Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                      <User className="w-5 h-5 text-blue-600" />
                      Contact Information
                    </h3>
                    <dl className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Contact Person</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.contactPerson}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Email</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.contactEmail}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Phone</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.contactPhone}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Location</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.location}</dd>
                      </div>
                    </dl>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-blue-600" />
                      Company Details
                    </h3>
                    <dl className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Status</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">
                          <Badge variant={statusColors[selectedClient.status] as any} dot size="sm">{selectedClient.status}</Badge>
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Size</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">
                          <Badge variant="outline" size="sm" className={sizeColors[selectedClient.size]}>{selectedClient.size}</Badge>
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Open Jobs</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.openJobs}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Total Placements</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.totalPlacements}</dd>
                      </div>
                    </dl>
                  </div>
                </div>

                {/* Financials */}
                <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                  <h3 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-green-600" />
                    Financial Summary
                  </h3>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">{selectedClient.currency} {selectedClient.revenue.toLocaleString()}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Total Revenue</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">{selectedClient.totalPlacements}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Placements</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">{selectedClient.totalPlacements > 0 ? `$${(selectedClient.revenue / selectedClient.totalPlacements).toLocaleString()}` : '$0'}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Avg. per Placement</p>
                    </div>
                  </div>
                </div>

                {/* Contract */}
                <div>
                  <h3 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-orange-600" />
                    Contract Details
                  </h3>
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <dt className="text-gray-500 dark:text-gray-400">Contract Start</dt>
                      <dd className="font-medium text-gray-900 dark:text-white">{new Date(selectedClient.contractStart).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-500 dark:text-gray-400">Contract End</dt>
                      <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.contractEnd ? new Date(selectedClient.contractEnd).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'Ongoing'}</dd>
                    </div>
                  </dl>
                </div>

                {/* Tags */}
                <div>
                  <h3 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-purple-600" />
                    Tags
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedClient.tags.map((tag) => (
                      <Badge key={tag} variant="outline" size="sm">{tag}</Badge>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <Button onClick={() => window.open(`mailto:${selectedClient.contactEmail}`)}>
                    <Mail className="w-4 h-4 mr-1" />
                    Email Client
                  </Button>
                  <Button variant="outline" onClick={() => window.open(`tel:${selectedClient.contactPhone}`)}>
                    <Phone className="w-4 h-4 mr-1" />
                    Call Client
                  </Button>
                  <Button variant="outline">
                    <Briefcase className="w-4 h-4 mr-1" />
                    View Jobs
                  </Button>
                  <Button variant="outline">
                    <Users className="w-4 h-4 mr-1" />
                    View Placements
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}