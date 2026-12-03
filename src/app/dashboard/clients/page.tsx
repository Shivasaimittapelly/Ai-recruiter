'use client';

import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Plus, Search, Download, Building2, Users, User, Briefcase, DollarSign, MoreVertical, Eye, Edit, Trash2, Mail, Phone, MapPin, Calendar, Loader2, AlertCircle, RefreshCw } from 'lucide-react';

interface Client {
  id: string;
  name: string;
  companyName: string | null;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  vendor: string | null;
  rateCard: unknown;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  recruiterOwner: { id: string; firstName: string; lastName: string; email: string; avatar?: string | null } | null;
  _count: {
    jobDescriptions: number;
    submissions: number;
  };
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const fetchClients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      if (searchQuery) params.set('search', searchQuery);
      params.set('sortBy', 'name');
      params.set('sortOrder', 'asc');

      const res = await fetch(`/api/clients?${params.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }
        throw new Error(`Failed to load clients (${res.status})`);
      }
      const data = await res.json();
      setClients(data.clients || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong loading clients');
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery]);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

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
              {client.companyName && client.companyName !== client.name && (
                <p className="text-sm text-gray-500 dark:text-gray-400">{client.companyName}</p>
              )}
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
          <p className="font-medium text-gray-900 dark:text-white">{client.contactPerson || '—'}</p>
          {client.email && (
            <p className="text-gray-500 dark:text-gray-400 flex items-center gap-1">
              <Mail className="w-3.5 h-3.5" />
              {client.email}
            </p>
          )}
          {client.phone && (
            <p className="text-gray-500 dark:text-gray-400 flex items-center gap-1">
              <Phone className="w-3.5 h-3.5" />
              {client.phone}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (client: Client) => (
        <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          <MapPin className="w-3.5 h-3.5" />
          {client.location || '—'}
        </div>
      ),
    },
    {
      key: 'recruiter',
      header: 'Recruiter',
      render: (client: Client) =>
        client.recruiterOwner
          ? `${client.recruiterOwner.firstName} ${client.recruiterOwner.lastName}`
          : 'Unassigned',
    },
    {
      key: 'jobs',
      header: 'Open Jobs',
      render: (client: Client) => (
        <div className="text-center">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{client._count.jobDescriptions}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">jobs</p>
        </div>
      ),
    },
    {
      key: 'submissions',
      header: 'Submissions',
      render: (client: Client) => (
        <div className="text-center">
          <p className="text-xl font-bold text-gray-900 dark:text-white">{client._count.submissions}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">total</p>
        </div>
      ),
    },
    {
      key: 'added',
      header: 'Added',
      render: (client: Client) => (
        <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          <Calendar className="w-3.5 h-3.5" />
          {new Date(client.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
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
          {client.email && (
            <a href={`mailto:${client.email}`} className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Email">
              <Mail className="w-4 h-4" />
            </a>
          )}
        </div>
      ),
    },
  ];

  const activeClients = clients.length;
  const totalJobs = clients.reduce((sum, c) => sum + c._count.jobDescriptions, 0);
  const totalSubmissions = clients.reduce((sum, c) => sum + c._count.submissions, 0);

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
            <Button variant="outline" onClick={fetchClients} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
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
                <p className="text-sm text-gray-500 dark:text-gray-400">Total Clients</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{pagination.total}</p>
              </div>
              <Building2 className="w-8 h-8 text-blue-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">On This Page</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{activeClients}</p>
              </div>
              <Users className="w-8 h-8 text-emerald-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Job Descriptions</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalJobs}</p>
              </div>
              <Briefcase className="w-8 h-8 text-orange-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Submissions</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalSubmissions}</p>
              </div>
              <DollarSign className="w-8 h-8 text-green-600" />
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
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </Card>

        {/* Loading / Error states */}
        {loading && (
          <div className="flex items-center justify-center py-12 text-gray-500 dark:text-gray-400">
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
            Loading clients...
          </div>
        )}
        {!loading && error && (
          <Card variant="default" padding="md">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertCircle className="w-5 h-5" />
              <span>{error}</span>
              <Button variant="outline" size="sm" onClick={fetchClients} className="ml-auto">
                Try again
              </Button>
            </div>
          </Card>
        )}

        {/* Clients Table */}
        {!loading && !error && (
          <Card variant="default" padding="none" className="overflow-hidden">
            <Table
              columns={columns}
              data={clients}
              keyExtractor={(c) => c.id}
              emptyMessage={clients.length === 0 ? 'No clients yet. Add your first client to start tracking jobs and submissions.' : 'No clients found matching your criteria'}
              hoverable
              striped
            />
          </Card>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {pagination.total > 0
              ? `Showing ${(pagination.page - 1) * pagination.limit + 1}–${Math.min(pagination.page * pagination.limit, pagination.total)} of ${pagination.total} clients`
              : 'No clients'}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!loading && pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={!loading && (pagination.page >= pagination.totalPages || pagination.total === 0)}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>

        {/* Client Detail Modal */}
        {showDetail && selectedClient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">{selectedClient.name}</h2>
                  {selectedClient.companyName && (
                    <p className="text-sm text-gray-500 dark:text-gray-400">{selectedClient.companyName}</p>
                  )}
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
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.contactPerson || '—'}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Email</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.email || '—'}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Phone</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.phone || '—'}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Location</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.location || '—'}</dd>
                      </div>
                    </dl>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-blue-600" />
                      Account Details
                    </h3>
                    <dl className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Recruiter</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">
                          {selectedClient.recruiterOwner
                            ? `${selectedClient.recruiterOwner.firstName} ${selectedClient.recruiterOwner.lastName}`
                            : 'Unassigned'}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Vendor</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient.vendor || '—'}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Job Descriptions</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient._count.jobDescriptions}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500 dark:text-gray-400">Submissions</dt>
                        <dd className="font-medium text-gray-900 dark:text-white">{selectedClient._count.submissions}</dd>
                      </div>
                    </dl>
                  </div>
                </div>

                {selectedClient.notes && (
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white mb-3">Notes</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{selectedClient.notes}</p>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                  {selectedClient.email && (
                    <Button onClick={() => window.open(`mailto:${selectedClient.email}`)}>
                      <Mail className="w-4 h-4 mr-1" />
                      Email Client
                    </Button>
                  )}
                  {selectedClient.phone && (
                    <Button variant="outline" onClick={() => window.open(`tel:${selectedClient.phone}`)}>
                      <Phone className="w-4 h-4 mr-1" />
                      Call Client
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
