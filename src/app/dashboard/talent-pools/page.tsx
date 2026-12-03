'use client';

import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Plus, Search, Download, Users, FolderPlus, Settings, MoreVertical, Eye, Edit, Trash2, Mail, Phone, Linkedin, MapPin, Briefcase, Loader2, AlertCircle, RefreshCw, UserMinus } from 'lucide-react';

interface TalentPool {
  id: string;
  name: string;
  description: string | null;
  color: string;
  icon: string | null;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; firstName: string; lastName: string; email: string } | null;
  _count: { entries: number };
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface PoolCandidate {
  id: string; // entry id
  candidateId: string;
  notes: string | null;
  createdAt: string;
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    linkedIn: string | null;
    currentLocation: string | null;
    totalExperience: number | null;
    primarySkill: string | null;
    secondarySkills: string[];
    currentCompany: string | null;
    status: 'ACTIVE' | 'ARCHIVED' | 'ON_HOLD' | 'PLACED';
    jobTitle: string | null;
  };
  addedBy: { id: string; firstName: string; lastName: string; email: string } | null;
}

const statusColors = {
  ACTIVE: 'success',
  PLACED: 'info',
  ON_HOLD: 'warning',
  ARCHIVED: 'default',
} as const;

export default function TalentPoolsPage() {
  const [pools, setPools] = useState<TalentPool[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  // Pool candidates modal state
  const [selectedPool, setSelectedPool] = useState<TalentPool | null>(null);
  const [showCandidates, setShowCandidates] = useState(false);
  const [poolCandidates, setPoolCandidates] = useState<PoolCandidate[]>([]);
  const [candidatePagination, setCandidatePagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [candidatesError, setCandidatesError] = useState<string | null>(null);
  const [candidatePage, setCandidatePage] = useState(1);
  const [removing, setRemoving] = useState<string | null>(null);

  const fetchPools = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      if (searchQuery) params.set('search', searchQuery);
      params.set('sortBy', 'updatedAt');
      params.set('sortOrder', 'desc');

      const res = await fetch(`/api/talent-pools?${params.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }
        throw new Error(`Failed to load talent pools (${res.status})`);
      }
      const data = await res.json();
      setPools(data.talentPools || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong loading talent pools');
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery]);

  useEffect(() => {
    fetchPools();
  }, [fetchPools]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchPoolCandidates = useCallback(async (poolId: string, pageNum: number) => {
    setCandidatesLoading(true);
    setCandidatesError(null);
    try {
      const params = new URLSearchParams();
      params.set('includeCandidates', 'true');
      params.set('candidatePage', String(pageNum));
      params.set('candidateLimit', '20');

      const res = await fetch(`/api/talent-pools/${poolId}?${params.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }
        throw new Error(`Failed to load pool candidates (${res.status})`);
      }
      const data = await res.json();
      setPoolCandidates(data.candidates?.data || []);
      setCandidatePagination(data.candidates?.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
    } catch (err) {
      setCandidatesError(err instanceof Error ? err.message : 'Something went wrong loading pool candidates');
    } finally {
      setCandidatesLoading(false);
    }
  }, []);

  const openPool = (pool: TalentPool) => {
    setSelectedPool(pool);
    setShowCandidates(true);
    setCandidatePage(1);
    fetchPoolCandidates(pool.id, 1);
  };

  const removeCandidate = async (entry: PoolCandidate) => {
    if (!selectedPool) return;
    setRemoving(entry.id);
    try {
      const res = await fetch(`/api/talent-pools/${selectedPool.id}?action=remove_candidates`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ candidateIds: [entry.candidateId] }),
      });
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }
        throw new Error('Failed to remove candidate from pool');
      }
      // Refresh modal list and pools list (counts changed)
      await fetchPoolCandidates(selectedPool.id, candidatePage);
      fetchPools();
    } catch (err) {
      setCandidatesError(err instanceof Error ? err.message : 'Something went wrong removing candidate');
    } finally {
      setRemoving(null);
    }
  };

  const candidateFullName = (c: PoolCandidate) => `${c.candidate.firstName} ${c.candidate.lastName}`.trim();

  const columns = [
    {
      key: 'pool',
      header: 'Talent Pool',
      render: (pool: TalentPool) => (
        <div className="cursor-pointer" onClick={() => openPool(pool)}>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: pool.color || '#3B82F6' }} />
            <p className="font-medium text-gray-900 dark:text-white">{pool.name}</p>
            {pool.isSystem && (
              <Badge variant="info" size="sm">System</Badge>
            )}
          </div>
          {pool.description && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">{pool.description}</p>
          )}
        </div>
      ),
    },
    {
      key: 'count',
      header: 'Candidates',
      render: (pool: TalentPool) => (
        <div className="text-center">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{pool._count.entries}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">members</p>
        </div>
      ),
    },
    {
      key: 'creator',
      header: 'Created By',
      render: (pool: TalentPool) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {pool.createdBy ? `${pool.createdBy.firstName} ${pool.createdBy.lastName}` : '—'}
        </div>
      ),
    },
    {
      key: 'updated',
      header: 'Last Updated',
      render: (pool: TalentPool) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {new Date(pool.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (pool: TalentPool) => (
        <div className="flex items-center gap-1">
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="View Candidates" onClick={() => openPool(pool)}>
            <Users className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Edit Pool">
            <Edit className="w-4 h-4" />
          </button>
          {!pool.isSystem && (
            <button className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Delete">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const poolCandidateColumns = [
    {
      key: 'candidate',
      header: 'Candidate',
      render: (entry: PoolCandidate) => (
        <div>
          <p className="font-medium text-gray-900 dark:text-white">{candidateFullName(entry)}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">{entry.candidate.jobTitle || '—'}</p>
          <p className="text-xs text-gray-400 dark:text-gray-500">{entry.candidate.email}</p>
        </div>
      ),
    },
    {
      key: 'skills',
      header: 'Skills',
      render: (entry: PoolCandidate) => (
        <div className="flex flex-wrap gap-1">
          {entry.candidate.primarySkill && (
            <Badge variant="success" size="sm">{entry.candidate.primarySkill}</Badge>
          )}
          {(entry.candidate.secondarySkills || []).slice(0, 3).map((skill) => (
            <Badge key={skill} variant="outline" size="sm">{skill}</Badge>
          ))}
          {(entry.candidate.secondarySkills || []).length > 3 && (
            <Badge variant="outline" size="sm">+{(entry.candidate.secondarySkills || []).length - 3}</Badge>
          )}
          {!entry.candidate.primarySkill && (entry.candidate.secondarySkills || []).length === 0 && (
            <span className="text-sm text-gray-400">—</span>
          )}
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (entry: PoolCandidate) => (
        <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          <MapPin className="w-3.5 h-3.5" />
          {entry.candidate.currentLocation || '—'}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (entry: PoolCandidate) => (
        <Badge
          variant={statusColors[entry.candidate.status] as any}
          dot
          size="sm"
        >
          {entry.candidate.status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'addedDate',
      header: 'Added',
      render: (entry: PoolCandidate) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {new Date(entry.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (entry: PoolCandidate) => (
        <div className="flex items-center gap-1">
          {entry.candidate.email && (
            <a
              href={`mailto:${entry.candidate.email}`}
              className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label="Email"
            >
              <Mail className="w-4 h-4" />
            </a>
          )}
          {entry.candidate.linkedIn && (
            <a
              href={entry.candidate.linkedIn}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label="LinkedIn"
            >
              <Linkedin className="w-4 h-4" />
            </a>
          )}
          <button
            className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50"
            aria-label="Remove from pool"
            disabled={removing === entry.id}
            onClick={() => removeCandidate(entry)}
          >
            {removing === entry.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserMinus className="w-4 h-4" />}
          </button>
        </div>
      ),
    },
  ];

  const totalMembers = pools.reduce((sum, p) => sum + p._count.entries, 0);
  const systemPools = pools.filter(p => p.isSystem).length;
  const customPools = pools.filter(p => !p.isSystem).length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Talent Pools</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Organize and manage curated candidate pools</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={fetchPools} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="outline">
              <Download className="w-4 h-4 mr-1" />
              Export
            </Button>
            <Button>
              <Plus className="w-4 h-4 mr-1" />
              Create Pool
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Total Pools</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{pagination.total}</p>
              </div>
              <FolderPlus className="w-8 h-8 text-blue-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Members (This Page)</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalMembers}</p>
              </div>
              <Users className="w-8 h-8 text-green-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">System Pools</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{systemPools}</p>
              </div>
              <Settings className="w-8 h-8 text-emerald-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Custom Pools</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{customPools}</p>
              </div>
              <Users className="w-8 h-8 text-purple-600" />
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
                placeholder="Search talent pools..."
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
            Loading talent pools...
          </div>
        )}
        {!loading && error && (
          <Card variant="default" padding="md">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertCircle className="w-5 h-5" />
              <span>{error}</span>
              <Button variant="outline" size="sm" onClick={fetchPools} className="ml-auto">
                Try again
              </Button>
            </div>
          </Card>
        )}

        {/* Talent Pools Table */}
        {!loading && !error && (
          <Card variant="default" padding="none" className="overflow-hidden">
            <Table
              columns={columns}
              data={pools}
              keyExtractor={(p) => p.id}
              emptyMessage={pools.length === 0 ? 'No talent pools yet. Create your first pool to organize candidates.' : 'No talent pools found matching your criteria'}
              hoverable
              striped
            />
          </Card>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {pagination.total > 0
              ? `Showing ${(pagination.page - 1) * pagination.limit + 1}–${Math.min(pagination.page * pagination.limit, pagination.total)} of ${pagination.total} pools`
              : 'No pools'}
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

        {/* Pool Candidates Modal */}
        {showCandidates && selectedPool && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: selectedPool.color || '#3B82F6' }} />
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">{selectedPool.name}</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{candidatePagination.total} candidates</p>
                  </div>
                </div>
                <button onClick={() => { setShowCandidates(false); setSelectedPool(null); }} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="overflow-y-auto flex-1">
                {candidatesLoading && (
                  <div className="flex items-center justify-center py-12 text-gray-500 dark:text-gray-400">
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    Loading candidates...
                  </div>
                )}
                {!candidatesLoading && candidatesError && (
                  <div className="flex items-center gap-3 m-4 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                    <AlertCircle className="w-5 h-5" />
                    <span>{candidatesError}</span>
                    <Button variant="outline" size="sm" onClick={() => fetchPoolCandidates(selectedPool.id, candidatePage)} className="ml-auto">
                      Try again
                    </Button>
                  </div>
                )}
                {!candidatesLoading && !candidatesError && (
                  <Card variant="default" padding="none" className="m-4">
                    <Table
                      columns={poolCandidateColumns}
                      data={poolCandidates}
                      keyExtractor={(c) => c.id}
                      emptyMessage="No candidates in this pool yet. Add candidates from the Candidates page."
                      hoverable
                      striped
                    />
                  </Card>
                )}
              </div>
              {candidatePagination.totalPages > 1 && (
                <div className="px-6 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Page {candidatePagination.page} of {candidatePagination.totalPages}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={candidatePagination.page <= 1}
                      onClick={() => {
                        const next = Math.max(1, candidatePagination.page - 1);
                        setCandidatePage(next);
                        fetchPoolCandidates(selectedPool.id, next);
                      }}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={candidatePagination.page >= candidatePagination.totalPages}
                      onClick={() => {
                        const next = candidatePagination.page + 1;
                        setCandidatePage(next);
                        fetchPoolCandidates(selectedPool.id, next);
                      }}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
