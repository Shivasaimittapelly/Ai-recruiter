'use client';

import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Brain, Target, Sparkles, BarChart3, TrendingUp, Eye, Zap, Mail, Phone, Linkedin, MapPin, Briefcase, Loader2, AlertCircle, RefreshCw, Search, MessageSquare, X } from 'lucide-react';
import { clsx } from 'clsx';

interface MatchResult {
  id: string;
  matchScore: number;
  matchStatus: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  strongMatches: string[];
  partialMatches: string[];
  missingSkills: string[];
  aiExplanation: string | null;
  matchedAt: string;
  jobDescription: { id: string; title: string; status: string };
  candidate: { id: string; firstName: string; lastName: string; email: string; jobTitle: string | null };
  _count: { details: number };
}

interface MatchDetail {
  id: string;
  matchScore: number;
  matchStatus: string;
  strongMatches: string[];
  partialMatches: string[];
  missingSkills: string[];
  aiExplanation: string | null;
  aiRecommendation: string | null;
  concerns: string[];
  matchedAt: string;
  jobDescription: {
    id: string;
    title: string;
    aiSummary: string | null;
    requiredSkills: string[];
    preferredSkills: string[];
    responsibilities: string[];
    yearsExperience: string | null;
    education: string | null;
    certifications: string[];
    technologies: string[];
    niceToHave: string[];
    employmentType: string | null;
    location: string | null;
    client: { id: string; name: string; companyName: string | null } | null;
  };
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
    currentCompany: string | null;
  };
  details: {
    id: string;
    jdRequirement: string;
    jdCategory: string | null;
    candidateEvidence: string | null;
    matchType: string;
    confidence: number | null;
  }[];
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
];

const statusColors = {
  PENDING: 'warning',
  PROCESSING: 'info',
  COMPLETED: 'success',
  FAILED: 'danger',
} as const;

const matchTypeColors: Record<string, string> = {
  STRONG_MATCH: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  PARTIAL_MATCH: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  MISSING: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  UNKNOWN: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
};

const matchTypeLabels: Record<string, string> = {
  STRONG_MATCH: 'Strong',
  PARTIAL_MATCH: 'Partial',
  MISSING: 'Missing',
  UNKNOWN: 'Unknown',
};

function scoreColor(score: number) {
  if (score >= 90) return 'bg-green-500';
  if (score >= 80) return 'bg-blue-500';
  if (score >= 70) return 'bg-yellow-500';
  return 'bg-red-500';
}

export default function AIMatchingPage() {
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Detail modal state
  const [showDetail, setShowDetail] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<MatchResult | null>(null);
  const [matchDetail, setMatchDetail] = useState<MatchDetail | null>(null);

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

      const res = await fetch(`/api/matching?${params.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }
        throw new Error(`Failed to load AI matches (${res.status})`);
      }
      const data = await res.json();
      setMatches(data.matches || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong loading AI matches');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  // Debounced search (client-side filter)
  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput.trim().toLowerCase()), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const filteredMatches = matches.filter((m) => {
    if (!searchQuery) return true;
    const candidateName = `${m.candidate.firstName} ${m.candidate.lastName}`.toLowerCase();
    return (
      candidateName.includes(searchQuery) ||
      m.jobDescription.title.toLowerCase().includes(searchQuery) ||
      (m.candidate.jobTitle || '').toLowerCase().includes(searchQuery)
    );
  });

  const openDetail = async (match: MatchResult) => {
    setSelectedMatch(match);
    setShowDetail(true);
    setMatchDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/matching/${match.id}`, { credentials: 'include' });
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }
        throw new Error(`Failed to load match analysis (${res.status})`);
      }
      const data = await res.json();
      setMatchDetail(data.match);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Something went wrong loading the analysis');
    } finally {
      setDetailLoading(false);
    }
  };

  const candidateName = (m: MatchResult) => `${m.candidate.firstName} ${m.candidate.lastName}`.trim();

  const columns = [
    {
      key: 'match',
      header: 'AI Match',
      render: (match: MatchResult) => (
        <div className="cursor-pointer" onClick={() => openDetail(match)}>
          <div className="flex items-center gap-3">
            <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-sm', scoreColor(match.matchScore))}>
              {Math.round(match.matchScore)}%
            </div>
            <div>
              <p className="font-medium text-gray-900 dark:text-white">{candidateName(match)}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{match.candidate.jobTitle || '—'}</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1">
                <Target className="w-3 h-3" />
                {match.jobDescription.title}
              </p>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'skillBreakdown',
      header: 'Skills',
      render: (match: MatchResult) => (
        <div className="flex flex-wrap gap-1">
          {match.strongMatches.slice(0, 3).map((skill) => (
            <Badge key={`s-${skill}`} variant="outline" size="sm" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
              {skill}
            </Badge>
          ))}
          {match.missingSkills.slice(0, 2).map((skill) => (
            <Badge key={`m-${skill}`} variant="outline" size="sm" className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
              −{skill}
            </Badge>
          ))}
          {match.strongMatches.length + match.missingSkills.length > 5 && (
            <Badge variant="outline" size="sm">+{match.strongMatches.length + match.missingSkills.length - 5}</Badge>
          )}
          {match.strongMatches.length === 0 && match.missingSkills.length === 0 && (
            <span className="text-sm text-gray-400">—</span>
          )}
        </div>
      ),
    },
    {
      key: 'analysis',
      header: 'Requirement Checks',
      render: (match: MatchResult) => (
        <div className="text-xs text-gray-600 dark:text-gray-400">
          <span className="font-medium text-gray-900 dark:text-white">{match._count.details}</span> analyzed
          {match.aiExplanation && (
            <p className="mt-1 max-w-xs truncate text-gray-500 dark:text-gray-400">{match.aiExplanation}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (match: MatchResult) => (
        <Badge variant={statusColors[match.matchStatus] as any} dot size="sm">
          {match.matchStatus}
        </Badge>
      ),
    },
    {
      key: 'date',
      header: 'Matched',
      render: (match: MatchResult) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {new Date(match.matchedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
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
            aria-label="View AI Analysis"
            onClick={() => openDetail(match)}
          >
            <Eye className="w-4 h-4" />
          </button>
          {match.candidate.email && (
            <a
              href={`mailto:${match.candidate.email}`}
              className="p-1.5 text-gray-400 hover:text-green-600 dark:hover:text-green-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label="Contact Candidate"
            >
              <MessageSquare className="w-4 h-4" />
            </a>
          )}
        </div>
      ),
    },
  ];

  const totalMatches = pagination.total;
  const highMatches = matches.filter((m) => m.matchScore >= 90).length;
  const completed = matches.filter((m) => m.matchStatus === 'COMPLETED').length;
  const avgScore = matches.length > 0 ? Math.round(matches.reduce((sum, m) => sum + m.matchScore, 0) / matches.length) : 0;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Brain className="w-6 h-6 text-purple-600" />
              AI Matching
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Deep AI analysis of candidate-job matches — click a match for the full skill-by-skill breakdown</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={fetchMatches} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button onClick={() => window.location.assign('/dashboard/job-descriptions')}>
              <Sparkles className="w-4 h-4 mr-1" />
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
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalMatches}</p>
              </div>
              <Target className="w-8 h-8 text-purple-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">High Matches (90%+)</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{highMatches}</p>
              </div>
              <TrendingUp className="w-8 h-8 text-green-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Analyzed</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{completed}</p>
              </div>
              <Zap className="w-8 h-8 text-emerald-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Avg Score (page)</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{avgScore}%</p>
              </div>
              <BarChart3 className="w-8 h-8 text-blue-600" />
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
                placeholder="Search candidate or job..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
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
          </div>
        </Card>

        {/* Loading / Error states */}
        {loading && (
          <div className="flex items-center justify-center py-12 text-gray-500 dark:text-gray-400">
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
            Loading AI matches...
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
              emptyMessage={
                matches.length === 0
                  ? 'No AI matches yet. Open a job description and click Match to generate AI matches.'
                  : 'No matches found matching your criteria'
              }
              hoverable
              striped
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

        {/* AI Analysis Detail Modal */}
        {showDetail && selectedMatch && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">{candidateName(selectedMatch)}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {selectedMatch.jobDescription.title}
                    {matchDetail?.jobDescription.client ? ` · ${matchDetail.jobDescription.client.name}` : ''}
                  </p>
                </div>
                <button onClick={() => { setShowDetail(false); setSelectedMatch(null); setMatchDetail(null); }} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Close">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="overflow-y-auto p-6 space-y-6">
                {detailLoading && (
                  <div className="flex items-center justify-center py-12 text-gray-500 dark:text-gray-400">
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    Loading AI analysis...
                  </div>
                )}
                {detailError && !detailLoading && (
                  <div className="flex items-center gap-3 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                    <AlertCircle className="w-5 h-5" />
                    <span>{detailError}</span>
                    <Button variant="outline" size="sm" onClick={() => openDetail(selectedMatch)} className="ml-auto">
                      Try again
                    </Button>
                  </div>
                )}

                {matchDetail && !detailLoading && (
                  <>
                    {/* Overall Score */}
                    <div className="bg-gradient-to-r from-purple-500 to-blue-500 rounded-xl p-6 text-white">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm opacity-90">Overall AI Match Score</p>
                          <p className="text-4xl font-bold">{Math.round(matchDetail.matchScore)}%</p>
                          <p className="text-xs opacity-75 mt-1">
                            Matched {new Date(matchDetail.matchedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <div className={clsx('w-24 h-24 rounded-full flex items-center justify-center text-2xl font-bold', scoreColor(matchDetail.matchScore))}>
                          {Math.round(matchDetail.matchScore)}%
                        </div>
                      </div>
                    </div>

                    {/* Candidate Snapshot */}
                    <div>
                      <h3 className="font-medium text-gray-900 dark:text-white mb-3">Candidate Snapshot</h3>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                          <Mail className="w-4 h-4 text-gray-400" />
                          <span className="truncate">{matchDetail.candidate.email || '—'}</span>
                        </div>
                        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                          <Phone className="w-4 h-4 text-gray-400" />
                          {matchDetail.candidate.phone || '—'}
                        </div>
                        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                          <MapPin className="w-4 h-4 text-gray-400" />
                          {matchDetail.candidate.currentLocation || '—'}
                        </div>
                        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                          <Briefcase className="w-4 h-4 text-gray-400" />
                          {matchDetail.candidate.currentCompany || '—'}
                        </div>
                        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                          <BarChart3 className="w-4 h-4 text-gray-400" />
                          {matchDetail.candidate.totalExperience != null
                            ? `${matchDetail.candidate.totalExperience} year${matchDetail.candidate.totalExperience === 1 ? '' : 's'} experience`
                            : '—'}
                        </div>
                        {matchDetail.candidate.linkedIn && (
                          <a
                            href={matchDetail.candidate.linkedIn}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            <Linkedin className="w-4 h-4" />
                            LinkedIn Profile
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Job Requirements Summary */}
                    <div>
                      <h3 className="font-medium text-gray-900 dark:text-white mb-3">Job Requirements — {matchDetail.jobDescription.title}</h3>
                      {matchDetail.jobDescription.aiSummary && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">{matchDetail.jobDescription.aiSummary}</p>
                      )}
                      <div className="space-y-2 text-sm">
                        {matchDetail.jobDescription.requiredSkills.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-gray-500 dark:text-gray-400 mr-1">Required:</span>
                            {matchDetail.jobDescription.requiredSkills.map((s) => (
                              <Badge key={s} variant="danger" size="sm">{s}</Badge>
                            ))}
                          </div>
                        )}
                        {matchDetail.jobDescription.preferredSkills.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-gray-500 dark:text-gray-400 mr-1">Preferred:</span>
                            {matchDetail.jobDescription.preferredSkills.map((s) => (
                              <Badge key={s} variant="info" size="sm">{s}</Badge>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-4 text-gray-600 dark:text-gray-400">
                          {matchDetail.jobDescription.yearsExperience && <span>Experience: {matchDetail.jobDescription.yearsExperience}</span>}
                          {matchDetail.jobDescription.location && <span>Location: {matchDetail.jobDescription.location}</span>}
                          {matchDetail.jobDescription.employmentType && <span>Type: {matchDetail.jobDescription.employmentType}</span>}
                        </div>
                      </div>
                    </div>

                    {/* Skill-by-Skill Analysis */}
                    <div>
                      <h3 className="font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                        <Zap className="w-5 h-5 text-purple-600" />
                        Requirement-by-Requirement Analysis
                      </h3>
                      {matchDetail.details.length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="text-left text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                                <th className="pb-2 px-3">Requirement</th>
                                <th className="pb-2 px-3">Category</th>
                                <th className="pb-2 px-3">Match</th>
                                <th className="pb-2 px-3">Evidence from Candidate</th>
                              </tr>
                            </thead>
                            <tbody>
                              {matchDetail.details.map((d) => (
                                <tr key={d.id} className="border-b border-gray-100 dark:border-gray-800">
                                  <td className="py-2 px-3 font-medium text-gray-900 dark:text-white">{d.jdRequirement}</td>
                                  <td className="py-2 px-3 text-gray-500 dark:text-gray-400">{d.jdCategory?.replace(/_/g, ' ') || '—'}</td>
                                  <td className="py-2 px-3">
                                    <Badge variant="outline" size="sm" className={matchTypeColors[d.matchType] || matchTypeColors.UNKNOWN}>
                                      {matchTypeLabels[d.matchType] || d.matchType}
                                    </Badge>
                                  </td>
                                  <td className="py-2 px-3 text-gray-600 dark:text-gray-400">{d.candidateEvidence || '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-sm text-gray-500 dark:text-gray-400 mr-1">Strong:</span>
                            {matchDetail.strongMatches.length > 0
                              ? matchDetail.strongMatches.map((s) => <Badge key={s} variant="success" size="sm">{s}</Badge>)
                              : <span className="text-sm text-gray-400">none</span>}
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-sm text-gray-500 dark:text-gray-400 mr-1">Partial:</span>
                            {matchDetail.partialMatches.length > 0
                              ? matchDetail.partialMatches.map((s) => <Badge key={s} variant="warning" size="sm">{s}</Badge>)
                              : <span className="text-sm text-gray-400">none</span>}
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-sm text-gray-500 dark:text-gray-400 mr-1">Missing:</span>
                            {matchDetail.missingSkills.length > 0
                              ? matchDetail.missingSkills.map((s) => <Badge key={s} variant="danger" size="sm">{s}</Badge>)
                              : <span className="text-sm text-gray-400">none</span>}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* AI Reasoning */}
                    {(matchDetail.aiExplanation || matchDetail.aiRecommendation || matchDetail.concerns.length > 0) && (
                      <div>
                        <h3 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                          <Brain className="w-5 h-5 text-purple-600" />
                          AI Reasoning
                        </h3>
                        <div className="space-y-3">
                          {matchDetail.aiExplanation && (
                            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 border-l-4 border-purple-500">
                              <p className="text-xs font-medium text-purple-600 dark:text-purple-400 mb-1">Analysis</p>
                              <p className="text-gray-700 dark:text-gray-300">{matchDetail.aiExplanation}</p>
                            </div>
                          )}
                          {matchDetail.aiRecommendation && (
                            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 border-l-4 border-blue-500">
                              <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-1">Recommendation</p>
                              <p className="text-gray-700 dark:text-gray-300">{matchDetail.aiRecommendation}</p>
                            </div>
                          )}
                          {matchDetail.concerns.length > 0 && (
                            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 border-l-4 border-yellow-500">
                              <p className="text-xs font-medium text-yellow-600 dark:text-yellow-400 mb-1">Concerns</p>
                              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1">
                                {matchDetail.concerns.map((c, i) => <li key={i}>{c}</li>)}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                      {matchDetail.candidate.email && (
                        <Button onClick={() => window.open(`mailto:${matchDetail.candidate.email}`)}>
                          <MessageSquare className="w-4 h-4 mr-1" />
                          Contact Candidate
                        </Button>
                      )}
                      <Button variant="outline" onClick={() => window.location.assign(`/dashboard/candidates?search=${encodeURIComponent(matchDetail.candidate.email)}`)}>
                        <Eye className="w-4 h-4 mr-1" />
                        View Candidate
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
