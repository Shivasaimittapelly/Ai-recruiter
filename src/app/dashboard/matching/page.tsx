'use client';

import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Brain, User, Briefcase, Sparkles, CheckCircle, XCircle, Target, Loader2, AlertCircle, RefreshCw, Search } from 'lucide-react';
import { clsx } from 'clsx';

interface MatchResult {
  id: string;
  matchScore: number;
  matchStatus: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  strongMatches: string[];
  partialMatches: string[];
  missingSkills: string[];
  aiExplanation: string | null;
  aiRecommendation: string | null;
  concerns: string[];
  matchedAt: string;
  jobDescription: { id: string; title: string; status: string };
  candidate: { id: string; firstName: string; lastName: string; email: string; jobTitle: string | null };
  _count: { details: number };
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'FAILED', label: 'Failed' },
];

const statusColors = {
  PENDING: 'warning',
  PROCESSING: 'info',
  COMPLETED: 'success',
  FAILED: 'danger',
} as const;

export default function MatchingPage() {
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [minScore, setMinScore] = useState(0);
  const [page, setPage] = useState(1);

  const fetchMatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      params.set('sortBy', 'matchScore');
      params.set('sortOrder', 'desc');
      if (statusFilter) params.set('status', statusFilter);
      if (minScore > 0) params.set('minScore', String(minScore));

      const res = await fetch(`/api/matching?${params.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }
        throw new Error(`Failed to load matches (${res.status})`);
      }
      const data = await res.json();
      setMatches(data.matches || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong loading matches');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, minScore]);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  // Client-side search filter (candidate/job name)
  const searchLower = search.trim().toLowerCase();
  const filteredMatches = matches.filter((match) => {
    if (!searchLower) return true;
    const candidateName = `${match.candidate.firstName} ${match.candidate.lastName}`.toLowerCase();
    const jobTitle = (match.jobDescription.title || '').toLowerCase();
    return candidateName.includes(searchLower) || jobTitle.includes(searchLower);
  });

  const columns = [
    {
      key: 'match',
      header: 'Match',
      render: (match: MatchResult) => (
        <div className="cursor-pointer" onClick={() => setShowDetails(showDetails === match.id ? null : match.id)}>
          <div className="flex items-center gap-2">
            <p className="font-medium text-gray-900 dark:text-white">
              {match.candidate.firstName} {match.candidate.lastName}
            </p>
            <Target className="w-4 h-4 text-orange-500" />
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1">
            <User className="w-3.5 h-3.5" />
            {match.candidate.jobTitle || match.candidate.email}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 flex items-center gap-1">
            <Briefcase className="w-3 h-3" />
            {match.jobDescription.title}
          </p>
        </div>
      ),
    },
    {
      key: 'score',
      header: 'Match Score',
      render: (match: MatchResult) => {
        const color = match.matchScore >= 90 ? 'text-green-600 dark:text-green-400' : match.matchScore >= 80 ? 'text-yellow-600 dark:text-yellow-400' : match.matchScore >= 70 ? 'text-orange-600 dark:text-orange-400' : 'text-red-600 dark:text-red-400';
        const bgColor = match.matchScore >= 90 ? 'bg-green-600' : match.matchScore >= 80 ? 'bg-yellow-600' : match.matchScore >= 70 ? 'bg-orange-600' : 'bg-red-600';
        return (
          <div className="flex items-center gap-3">
            <div className="relative w-16 h-16">
              <svg className="w-16 h-16 transform -rotate-90">
                <circle
                  cx="32"
                  cy="32"
                  r="28"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  className="text-gray-200 dark:text-gray-700"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="28"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeDasharray={`${(Math.min(100, Math.max(0, match.matchScore)) / 100) * 175.93} 175.93`}
                  strokeLinecap="round"
                  className={clsx(bgColor, 'transition-all duration-500')}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className={clsx('text-sm font-bold', color)}>{Math.round(match.matchScore)}%</span>
              </div>
            </div>
            <Brain className="w-5 h-5 text-purple-600 dark:text-purple-400" />
          </div>
        );
      },
    },
    {
      key: 'skills',
      header: 'Skills Match',
      render: (match: MatchResult) => (
        <div className="max-w-xs">
          <div className="flex flex-wrap gap-1 mb-1">
            {match.strongMatches.slice(0, 3).map((skill: string) => (
              <Badge key={skill} variant="success" size="sm" dot>{skill}</Badge>
            ))}
            {match.strongMatches.length > 3 && (
              <Badge variant="outline" size="sm">+{match.strongMatches.length - 3}</Badge>
            )}
          </div>
          {match.missingSkills.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {match.missingSkills.slice(0, 2).map((skill: string) => (
                <Badge key={skill} variant="danger" size="sm" dot>{skill}</Badge>
              ))}
              {match.missingSkills.length > 2 && (
                <Badge variant="outline" size="sm">+{match.missingSkills.length - 2}</Badge>
              )}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (match: MatchResult) => (
        <Badge
          variant={statusColors[match.matchStatus] as any}
          dot
          size="sm"
        >
          {match.matchStatus}
        </Badge>
      ),
    },
    {
      key: 'date',
      header: 'Date Matched',
      render: (match: MatchResult) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {new Date(match.matchedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (match: MatchResult) => (
        <div className="flex items-center gap-1">
          <button
            className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label="View Details"
            onClick={() => setShowDetails(showDetails === match.id ? null : match.id)}
          >
            <CheckCircle className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const stats = {
    total: pagination.total,
    highMatch: matches.filter(m => m.matchScore >= 90).length,
    shortlisted: matches.filter(m => m.matchStatus === 'COMPLETED').length,
    pending: matches.filter(m => m.matchStatus === 'PENDING' || m.matchStatus === 'PROCESSING').length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              AI Candidate Matching
              <Sparkles className="w-5 h-5 text-purple-600" />
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">AI-powered semantic matching between candidates and jobs</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={fetchMatches} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="secondary" onClick={() => window.location.assign('/dashboard/job-descriptions')}>
              <Brain className="w-4 h-4 mr-1" />
              Run New Match
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Total Matches</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
              </div>
              <Target className="w-8 h-8 text-orange-500" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">High Match (90%+)</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.highMatch}</p>
              </div>
              <Sparkles className="w-8 h-8 text-green-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Completed</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.shortlisted}</p>
              </div>
              <User className="w-8 h-8 text-yellow-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">In Progress</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.pending}</p>
              </div>
              <Briefcase className="w-8 h-8 text-blue-600" />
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
                placeholder="Search matches..."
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
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="All Statuses"
                className="w-40"
              />
              <Select
                label="Min Score"
                options={[
                  { value: '0', label: 'All Scores' },
                  { value: '70', label: '70%+' },
                  { value: '80', label: '80%+' },
                  { value: '90', label: '90%+' },
                ]}
                value={minScore.toString()}
                onChange={(e) => {
                  setMinScore(Number(e.target.value));
                  setPage(1);
                }}
                className="w-36"
              />
            </div>
          </div>
        </Card>

        {/* Loading / Error states */}
        {loading && (
          <div className="flex items-center justify-center py-12 text-gray-500 dark:text-gray-400">
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
            Loading matches...
          </div>
        )}
        {!loading && error && (
          <Card variant="default" padding="md">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertCircle className="w-5 h-5" />
              <span>{error}</span>
              <Button variant="outline" size="sm" onClick={fetchMatches} className="ml-auto">
                Try again
              </Button>
            </div>
          </Card>
        )}

        {/* Matches Table */}
        {!loading && !error && (
          <Card variant="default" padding="none" className="overflow-hidden">
            <Table
              columns={columns}
              data={filteredMatches}
              keyExtractor={(m) => m.id}
              emptyMessage={matches.length === 0 ? 'No matches yet. Open a job description and click Match to generate AI matches.' : 'No matches found matching your criteria'}
              hoverable
              striped
              expandable
              renderExpanded={(match: MatchResult) => (
                <div className="p-6 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-200 dark:border-gray-700">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* AI Reasoning */}
                    <div className="md:col-span-2">
                      <h4 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                        <Brain className="w-5 h-5 text-purple-600" />
                        AI Matching Reasoning
                      </h4>
                      <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed whitespace-pre-wrap">
                        {match.aiExplanation || 'No AI explanation available for this match.'}
                      </p>
                      {match.aiRecommendation && (
                        <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
                          <span className="font-medium text-gray-900 dark:text-white">Recommendation: </span>
                          {match.aiRecommendation}
                        </p>
                      )}
                      {match.concerns.length > 0 && (
                        <p className="mt-2 text-sm text-orange-600 dark:text-orange-400">
                          <span className="font-medium">Concerns: </span>
                          {match.concerns.join(', ')}
                        </p>
                      )}
                    </div>

                    {/* Skill Breakdown */}
                    <div className="space-y-4">
                      <div>
                        <h4 className="font-medium text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-green-600" />
                          Strong Matches ({match.strongMatches.length})
                        </h4>
                        <div className="flex flex-wrap gap-1">
                          {match.strongMatches.length > 0 ? (
                            match.strongMatches.map((skill: string) => (
                              <Badge key={skill} variant="success" size="sm" dot>{skill}</Badge>
                            ))
                          ) : (
                            <span className="text-sm text-gray-400">None</span>
                          )}
                        </div>
                      </div>
                      {match.partialMatches.length > 0 && (
                        <div>
                          <h4 className="font-medium text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                            <Target className="w-4 h-4 text-yellow-600" />
                            Partial Matches ({match.partialMatches.length})
                          </h4>
                          <div className="flex flex-wrap gap-1">
                            {match.partialMatches.map((skill: string) => (
                              <Badge key={skill} variant="warning" size="sm" dot>{skill}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      {match.missingSkills.length > 0 && (
                        <div>
                          <h4 className="font-medium text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                            <XCircle className="w-4 h-4 text-red-600" />
                            Missing Skills ({match.missingSkills.length})
                          </h4>
                          <div className="flex flex-wrap gap-1">
                            {match.missingSkills.map((skill: string) => (
                              <Badge key={skill} variant="danger" size="sm" dot>{skill}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            />
          </Card>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {pagination.total > 0
              ? `Showing ${(pagination.page - 1) * pagination.limit + 1}–${Math.min(pagination.page * pagination.limit, pagination.total)} of ${pagination.total} matches`
              : 'No matches'}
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
