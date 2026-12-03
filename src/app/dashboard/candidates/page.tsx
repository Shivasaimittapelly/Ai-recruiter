'use client';

import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Plus, Search, Filter, Download, Upload, MoreVertical, Mail, Phone, Linkedin, MapPin, Briefcase, Loader2, AlertCircle, RefreshCw } from 'lucide-react';

interface Candidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  linkedIn: string | null;
  currentLocation: string | null;
  preferredLocation: string | null;
  jobTitle: string | null;
  totalExperience: number | null;
  primarySkill: string | null;
  currentCompany: string | null;
  education: unknown;
  certifications: string[];
  source: string;
  status: 'ACTIVE' | 'ARCHIVED' | 'ON_HOLD' | 'PLACED';
  tags: string[];
  dateAdded: string;
  lastUpdated: string;
  _count: {
    resumes: number;
    submissions: number;
    talentPoolEntries: number;
  };
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PLACED', label: 'Placed' },
  { value: 'ON_HOLD', label: 'On Hold' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const statusColors = {
  ACTIVE: 'success',
  PLACED: 'info',
  ON_HOLD: 'warning',
  ARCHIVED: 'default',
} as const;

export default function CandidatesPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState<'dateAdded' | 'firstName' | 'totalExperience'>('dateAdded');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const fetchCandidates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      if (searchQuery) params.set('search', searchQuery);
      if (statusFilter) params.set('status', statusFilter);
      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);

      const res = await fetch(`/api/candidates?${params.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }
        throw new Error(`Failed to load candidates (${res.status})`);
      }
      const data = await res.json();
      setCandidates(data.candidates || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong loading candidates');
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, statusFilter, sortBy, sortOrder]);

  useEffect(() => {
    fetchCandidates();
  }, [fetchCandidates]);

  // Debounced search: update query after typing stops
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fullName = (c: Candidate) => `${c.firstName} ${c.lastName}`.trim();
  const initials = (c: Candidate) =>
    `${c.firstName?.[0] || ''}${c.lastName?.[0] || ''}`.toUpperCase() || '?';

  const columns = [
    {
      key: 'candidate',
      header: 'Candidate',
      render: (candidate: Candidate) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
            <span className="text-sm font-medium text-blue-600 dark:text-blue-400">
              {initials(candidate)}
            </span>
          </div>
          <div>
            <p className="font-medium text-gray-900 dark:text-white">{fullName(candidate)}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">{candidate.jobTitle || '—'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'skills',
      header: 'Primary Skill',
      render: (candidate: Candidate) => (
        <div className="flex flex-wrap gap-1">
          {candidate.primarySkill ? (
            <Badge variant="outline" size="sm">{candidate.primarySkill}</Badge>
          ) : (
            <span className="text-sm text-gray-400">—</span>
          )}
          {candidate.tags.slice(0, 2).map((tag) => (
            <Badge key={tag} variant="outline" size="sm" className="bg-gray-50 dark:bg-gray-800">{tag}</Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'experience',
      header: 'Experience',
      render: (candidate: Candidate) => (
        <div className="flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-gray-400" />
          <span>{candidate.totalExperience != null ? `${candidate.totalExperience} year${candidate.totalExperience === 1 ? '' : 's'}` : '—'}</span>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (candidate: Candidate) => (
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-gray-400" />
          <span>{candidate.currentLocation || '—'}</span>
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      render: (candidate: Candidate) => candidate.currentCompany || '—',
    },
    {
      key: 'status',
      header: 'Status',
      render: (candidate: Candidate) => (
        <Badge
          variant={statusColors[candidate.status] as any}
          dot
          size="sm"
        >
          {candidate.status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (candidate: Candidate) => (
        <div className="flex items-center gap-2">
          {candidate.email && (
            <a
              href={`mailto:${candidate.email}`}
              className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label="Email"
            >
              <Mail className="w-4 h-4" />
            </a>
          )}
          {candidate.phone && (
            <a
              href={`tel:${candidate.phone}`}
              className="p-1.5 text-gray-400 hover:text-green-600 dark:hover:text-green-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label="Call"
            >
              <Phone className="w-4 h-4" />
            </a>
          )}
          {candidate.linkedIn && (
            <a
              href={candidate.linkedIn}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label="LinkedIn"
            >
              <Linkedin className="w-4 h-4" />
            </a>
          )}
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="More options">
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Candidates</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Manage and track all candidates</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={fetchCandidates} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="outline">
              <Download className="w-4 h-4 mr-1" />
              Export
            </Button>
            <Button variant="outline">
              <Upload className="w-4 h-4 mr-1" />
              Bulk Upload
            </Button>
            <Button>
              <Plus className="w-4 h-4 mr-1" />
              Add Candidate
            </Button>
          </div>
        </div>

        {/* Search & Filters */}
        <Card variant="default" padding="md">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="search"
                placeholder="Search name, email, title, skill, company..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <Select
                label="Status"
                options={statusOptions}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="All Statuses"
                className="w-48"
              />
              <Select
                label="Sort By"
                options={[
                  { value: 'dateAdded', label: 'Date Added' },
                  { value: 'firstName', label: 'Name' },
                  { value: 'totalExperience', label: 'Experience' },
                ]}
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as any);
                  setPage(1);
                }}
                className="w-40"
              />
              <button
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                className="p-2.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                aria-label={sortOrder === 'asc' ? 'Sort descending' : 'Sort ascending'}
              >
                <Filter className={`w-5 h-5 ${sortOrder === 'asc' ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>
        </Card>

        {/* Loading / Error states */}
        {loading && (
          <div className="flex items-center justify-center py-12 text-gray-500 dark:text-gray-400">
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
            Loading candidates...
          </div>
        )}
        {!loading && error && (
          <Card variant="default" padding="md">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertCircle className="w-5 h-5" />
              <span>{error}</span>
              <Button variant="outline" size="sm" onClick={fetchCandidates} className="ml-auto">
                Try again
              </Button>
            </div>
          </Card>
        )}

        {/* Candidates Table */}
        {!loading && !error && (
          <Card variant="default" padding="none" className="overflow-hidden">
            <Table
              columns={columns}
              data={candidates}
              keyExtractor={(c) => c.id}
              emptyMessage={candidates.length === 0 ? 'No candidates yet. Add your first candidate or upload a resume.' : 'No candidates found matching your criteria'}
              hoverable
              striped
            />
          </Card>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {pagination.total > 0
              ? `Showing ${(pagination.page - 1) * pagination.limit + 1}–${Math.min(pagination.page * pagination.limit, pagination.total)} of ${pagination.total} candidates`
              : 'No candidates'}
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
      </div>
    </DashboardLayout>
  );
}
