'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Plus, Search, Filter, Download, Brain, Target, User, Briefcase, Sparkles, ArrowRight, CheckCircle, XCircle, MoreVertical, Eye, Edit, Trash2 } from 'lucide-react';
import { clsx } from 'clsx';

interface MatchResult {
  id: string;
  candidate: string;
  candidateEmail: string;
  candidateTitle: string;
  job: string;
  jobCompany: string;
  matchScore: number;
  strongMatches: string[];
  partialMatches: string[];
  missingSkills: string[];
  status: 'NEW' | 'REVIEWED' | 'SHORTLISTED' | 'CONTACTED' | 'INTERVIEWING' | 'REJECTED';
  aiReasoning: string;
  dateMatched: string;
}

const mockMatches: MatchResult[] = [
  {
    id: '1',
    candidate: 'Sarah Chen',
    candidateEmail: 'sarah.chen@email.com',
    candidateTitle: 'Senior React Developer',
    job: 'Senior React Developer',
    jobCompany: 'TechCorp Inc.',
    matchScore: 92,
    strongMatches: ['React', 'TypeScript', 'Next.js', 'Node.js', 'GraphQL', 'AWS'],
    partialMatches: ['Docker', 'Kubernetes'],
    missingSkills: ['Go', 'Microservices Architecture'],
    status: 'SHORTLISTED',
    aiReasoning: 'Excellent alignment on core React stack with 6 years experience. Strong TypeScript and Next.js expertise directly matches requirements. Minor gaps in Go and microservices can be bridged quickly.',
    dateMatched: '2024-01-18',
  },
  {
    id: '2',
    candidate: 'Marcus Johnson',
    candidateEmail: 'marcus.j@email.com',
    candidateTitle: 'Backend Engineer',
    job: 'Backend Engineer (Python/Django)',
    jobCompany: 'StartupXYZ',
    matchScore: 88,
    strongMatches: ['Python', 'Django', 'PostgreSQL', 'Docker', 'AWS'],
    partialMatches: ['Kubernetes', 'Celery'],
    missingSkills: ['FastAPI', 'GraphQL', 'GCP'],
    status: 'REVIEWED',
    aiReasoning: 'Strong Python/Django background with 5 years experience. Good cloud and containerization skills. Missing FastAPI and GraphQL experience but has solid foundation to learn quickly.',
    dateMatched: '2024-01-17',
  },
  {
    id: '3',
    candidate: 'David Park',
    candidateEmail: 'david.park@email.com',
    candidateTitle: 'Senior Python Developer',
    job: 'Data Scientist - ML',
    jobCompany: 'AI Innovations',
    matchScore: 95,
    strongMatches: ['Python', 'FastAPI', 'PostgreSQL', 'Redis', 'GCP', 'Machine Learning'],
    partialMatches: ['TensorFlow', 'PyTorch'],
    missingSkills: ['MLOps', 'Kubeflow'],
    status: 'INTERVIEWING',
    aiReasoning: 'Exceptional match with strong Python and ML engineering background. Direct experience with required tech stack. Minor gap in MLOps tooling but demonstrates rapid learning ability.',
    dateMatched: '2024-01-16',
  },
  {
    id: '4',
    candidate: 'Emily Zhang',
    candidateEmail: 'emily.zhang@email.com',
    candidateTitle: 'DevOps Engineer',
    job: 'DevOps Engineer',
    jobCompany: 'CloudScale',
    matchScore: 87,
    strongMatches: ['AWS', 'Terraform', 'Kubernetes', 'CI/CD', 'Prometheus', 'Grafana'],
    partialMatches: ['GCP', 'Azure'],
    missingSkills: ['ArgoCD', 'Helm', 'Istio'],
    status: 'NEW',
    aiReasoning: 'Strong DevOps foundation with excellent infrastructure-as-code and monitoring experience. Multi-cloud exposure is a plus. Missing some advanced GitOps tooling but core skills are solid.',
    dateMatched: '2024-01-19',
  },
  {
    id: '5',
    candidate: 'Priya Patel',
    candidateEmail: 'priya.patel@email.com',
    candidateTitle: 'Data Scientist',
    job: 'Data Scientist - ML',
    jobCompany: 'AI Innovations',
    matchScore: 82,
    strongMatches: ['Python', 'TensorFlow', 'PyTorch', 'Pandas', 'Scikit-learn', 'SQL'],
    partialMatches: ['MLOps', 'FastAPI'],
    missingSkills: ['GCP', 'Kubeflow', 'Production ML Systems'],
    status: 'REVIEWED',
    aiReasoning: 'Strong ML modeling skills with hands-on TensorFlow/PyTorch experience. Good statistical foundation. Needs more production ML engineering experience and cloud platform exposure.',
    dateMatched: '2024-01-15',
  },
  {
    id: '6',
    candidate: 'James Wilson',
    candidateEmail: 'james.wilson@email.com',
    candidateTitle: 'Frontend Developer',
    job: 'Frontend Developer (Vue.js)',
    jobCompany: 'FrontendLabs',
    matchScore: 78,
    strongMatches: ['Vue.js', 'Nuxt.js', 'TypeScript', 'Tailwind', 'Pinia', 'Vite'],
    partialMatches: ['React', 'Next.js'],
    missingSkills: ['GraphQL', 'Testing (Jest/Cypress)', 'Micro-frontends'],
    status: 'CONTACTED',
    aiReasoning: 'Solid Vue.js expertise with modern tooling experience. TypeScript and state management skills transfer well. React/Next.js experience is partial but adaptable.',
    dateMatched: '2024-01-14',
  },
];

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'NEW', label: 'New' },
  { value: 'REVIEWED', label: 'Reviewed' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'INTERVIEWING', label: 'Interviewing' },
  { value: 'REJECTED', label: 'Rejected' },
];

const statusColors = {
  NEW: 'default',
  REVIEWED: 'info',
  SHORTLISTED: 'warning',
  CONTACTED: 'success',
  INTERVIEWING: 'info',
  REJECTED: 'danger',
} as const;

export default function MatchingPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [minScore, setMinScore] = useState(0);
  const [showDetails, setShowDetails] = useState<string | null>(null);

  const filteredMatches = mockMatches
    .filter((match) => {
      const matchesSearch = match.candidate.toLowerCase().includes(search.toLowerCase()) ||
        match.job.toLowerCase().includes(search.toLowerCase()) ||
        match.jobCompany.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || match.status === statusFilter;
      const matchesScore = match.matchScore >= minScore;
      return matchesSearch && matchesStatus && matchesScore;
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  const columns = [
    {
      key: 'match',
      header: 'Match',
      render: (match: MatchResult) => (
        <div className="cursor-pointer" onClick={() => setShowDetails(showDetails === match.id ? null : match.id)}>
          <div className="flex items-center gap-2">
            <p className="font-medium text-gray-900 dark:text-white">{match.candidate}</p>
            <Target className="w-4 h-4 text-orange-500" />
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1">
            <User className="w-3.5 h-3.5" />
            {match.candidateTitle}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 flex items-center gap-1">
            <Briefcase className="w-3 h-3" />
            {match.job} at {match.jobCompany}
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
                  strokeDasharray={`${(match.matchScore / 100) * 175.93} 175.93`}
                  strokeLinecap="round"
                  className={clsx(bgColor, 'transition-all duration-500')}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className={clsx('text-sm font-bold', color)}>{match.matchScore}%</span>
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
          variant={statusColors[match.status] as any}
          dot
          size="sm"
        >
          {match.status}
        </Badge>
      ),
    },
    {
      key: 'date',
      header: 'Date Matched',
      render: (match: MatchResult) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {new Date(match.dateMatched).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (match: MatchResult) => (
        <div className="flex items-center gap-1">
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="View Details">
            <Eye className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Edit Status">
            <Edit className="w-4 h-4" />
          </button>
          {match.status === 'NEW' && (
            <>
              <button className="p-1.5 text-gray-400 hover:text-green-600 dark:hover:text-green-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Shortlist">
                <CheckCircle className="w-4 h-4" />
              </button>
              <button className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Reject">
                <XCircle className="w-4 h-4" />
              </button>
            </>
          )}
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="More options">
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const stats = {
    total: mockMatches.length,
    highMatch: mockMatches.filter(m => m.matchScore >= 90).length,
    shortlisted: mockMatches.filter(m => m.status === 'SHORTLISTED').length,
    interviewing: mockMatches.filter(m => m.status === 'INTERVIEWING').length,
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
            <Button variant="outline">
              <Download className="w-4 h-4 mr-1" />
              Export
            </Button>
            <Button variant="secondary">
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
                <p className="text-sm text-gray-500 dark:text-gray-400">Shortlisted</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.shortlisted}</p>
              </div>
              <User className="w-8 h-8 text-yellow-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">In Interview</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.interviewing}</p>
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
                onChange={(e) => setStatusFilter(e.target.value)}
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
                onChange={(e) => setMinScore(Number(e.target.value))}
                className="w-36"
              />
            </div>
          </div>
        </Card>

        {/* Matches Table */}
        <Card variant="default" padding="none" className="overflow-hidden">
          <Table
            columns={columns}
            data={filteredMatches}
            keyExtractor={(m) => m.id}
            emptyMessage="No matches found matching your criteria"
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
                    <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed">{match.aiReasoning}</p>
                  </div>

                  {/* Skill Breakdown */}
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        Strong Matches ({match.strongMatches.length})
                      </h4>
                      <div className="flex flex-wrap gap-1">
                        {match.strongMatches.map((skill: string) => (
                          <Badge key={skill} variant="success" size="sm" dot>{skill}</Badge>
                        ))}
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
      </div>
    </DashboardLayout>
  );
}