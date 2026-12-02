'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Plus, Search, Filter, Download, Brain, Target, Sparkles, Zap, BarChart3, TrendingUp, MoreVertical, Eye, Edit, Trash2, RefreshCw, Share2, MessageSquare } from 'lucide-react';
import { clsx } from 'clsx';

interface AIMatchResult {
  id: string;
  jobTitle: string;
  company: string;
  candidateName: string;
  candidateEmail: string;
  candidateTitle: string;
  overallScore: number;
  skillMatches: {
    skill: string;
    required: boolean;
    match: 'strong' | 'partial' | 'missing';
    candidateLevel: string;
  }[];
  experienceMatch: number;
  locationMatch: number;
  salaryMatch: number;
  aiReasoning: string;
  status: 'NEW' | 'REVIEWED' | 'SHORTLISTED' | 'CONTACTED' | 'REJECTED';
  createdAt: string;
}

const mockMatches: AIMatchResult[] = [
  {
    id: '1',
    jobTitle: 'Senior React Developer',
    company: 'TechCorp Inc.',
    candidateName: 'Sarah Chen',
    candidateEmail: 'sarah.chen@email.com',
    candidateTitle: 'Senior React Developer',
    overallScore: 94,
    skillMatches: [
      { skill: 'React', required: true, match: 'strong', candidateLevel: 'Expert (7 years)' },
      { skill: 'TypeScript', required: true, match: 'strong', candidateLevel: 'Expert (6 years)' },
      { skill: 'Next.js', required: true, match: 'strong', candidateLevel: 'Advanced (4 years)' },
      { skill: 'Node.js', required: true, match: 'partial', candidateLevel: 'Intermediate (3 years)' },
      { skill: 'GraphQL', required: false, match: 'strong', candidateLevel: 'Advanced (3 years)' },
      { skill: 'AWS', required: false, match: 'missing', candidateLevel: 'None' },
      { skill: 'Docker', required: false, match: 'partial', candidateLevel: 'Intermediate (2 years)' },
    ],
    experienceMatch: 95,
    locationMatch: 90,
    salaryMatch: 85,
    aiReasoning: 'Sarah is an exceptional match for this role. She has 7 years of React experience with deep expertise in TypeScript and Next.js - the core requirements. Her GraphQL experience is a strong bonus. The only gap is AWS, but her Docker experience shows cloud infrastructure familiarity. Her expected salary aligns well with the range.',
    status: 'SHORTLISTED',
    createdAt: '2024-01-20T10:30:00Z',
  },
  {
    id: '2',
    jobTitle: 'Backend Engineer (Python/Django)',
    company: 'StartupXYZ',
    candidateName: 'Marcus Johnson',
    candidateEmail: 'marcus.j@email.com',
    candidateTitle: 'Backend Engineer',
    overallScore: 88,
    skillMatches: [
      { skill: 'Python', required: true, match: 'strong', candidateLevel: 'Expert (6 years)' },
      { skill: 'Django', required: true, match: 'strong', candidateLevel: 'Expert (5 years)' },
      { skill: 'PostgreSQL', required: true, match: 'strong', candidateLevel: 'Advanced (5 years)' },
      { skill: 'Docker', required: true, match: 'strong', candidateLevel: 'Advanced (4 years)' },
      { skill: 'Kubernetes', required: false, match: 'partial', candidateLevel: 'Intermediate (2 years)' },
      { skill: 'Redis', required: false, match: 'strong', candidateLevel: 'Advanced (3 years)' },
      { skill: 'AWS', required: false, match: 'missing', candidateLevel: 'Basic (1 year)' },
    ],
    experienceMatch: 92,
    locationMatch: 75,
    salaryMatch: 90,
    aiReasoning: 'Marcus has excellent Python/Django expertise matching all required skills. Strong database and containerization experience. Kubernetes knowledge is developing but functional. Location preference for remote work may need discussion. Salary expectations are within range.',
    status: 'REVIEWED',
    createdAt: '2024-01-19T14:15:00Z',
  },
  {
    id: '3',
    jobTitle: 'DevOps Engineer',
    company: 'CloudScale',
    candidateName: 'Emily Zhang',
    candidateEmail: 'emily.zhang@email.com',
    candidateTitle: 'DevOps Engineer',
    overallScore: 91,
    skillMatches: [
      { skill: 'AWS', required: true, match: 'strong', candidateLevel: 'Expert (5 years)' },
      { skill: 'Terraform', required: true, match: 'strong', candidateLevel: 'Advanced (4 years)' },
      { skill: 'Kubernetes', required: true, match: 'strong', candidateLevel: 'Advanced (4 years)' },
      { skill: 'CI/CD', required: true, match: 'strong', candidateLevel: 'Expert (5 years)' },
      { skill: 'Prometheus', required: false, match: 'strong', candidateLevel: 'Advanced (3 years)' },
      { skill: 'Grafana', required: false, match: 'strong', candidateLevel: 'Advanced (3 years)' },
      { skill: 'Python', required: false, match: 'partial', candidateLevel: 'Intermediate (2 years)' },
    ],
    experienceMatch: 94,
    locationMatch: 80,
    salaryMatch: 88,
    aiReasoning: 'Emily is a top-tier DevOps candidate with expert-level AWS and Infrastructure as Code skills. Her Kubernetes and CI/CD experience directly matches requirements. Monitoring stack expertise (Prometheus/Grafana) is a significant bonus. Python scripting ability adds automation value.',
    status: 'SHORTLISTED',
    createdAt: '2024-01-18T09:45:00Z',
  },
  {
    id: '4',
    jobTitle: 'Frontend Developer (Vue.js)',
    company: 'FrontendLabs',
    candidateName: 'James Wilson',
    candidateEmail: 'james.wilson@email.com',
    candidateTitle: 'Frontend Developer',
    overallScore: 78,
    skillMatches: [
      { skill: 'Vue.js', required: true, match: 'strong', candidateLevel: 'Advanced (4 years)' },
      { skill: 'TypeScript', required: true, match: 'partial', candidateLevel: 'Intermediate (2 years)' },
      { skill: 'Tailwind CSS', required: true, match: 'strong', candidateLevel: 'Advanced (3 years)' },
      { skill: 'Vite', required: false, match: 'strong', candidateLevel: 'Advanced (2 years)' },
      { skill: 'React', required: false, match: 'partial', candidateLevel: 'Intermediate (2 years)' },
      { skill: 'Testing (Vitest/Jest)', required: false, match: 'missing', candidateLevel: 'None' },
      { skill: 'State Management (Pinia/Vuex)', required: false, match: 'partial', candidateLevel: 'Intermediate (2 years)' },
    ],
    experienceMatch: 80,
    locationMatch: 85,
    salaryMatch: 92,
    aiReasoning: 'James has solid Vue.js experience with modern tooling (Vite, Tailwind). TypeScript skills are developing but functional. Lack of testing experience is a concern for a senior role. React knowledge provides flexibility. Salary expectations are favorable.',
    status: 'NEW',
    createdAt: '2024-01-21T11:20:00Z',
  },
  {
    id: '5',
    jobTitle: 'Data Scientist - ML',
    company: 'AI Innovations',
    candidateName: 'Priya Patel',
    candidateEmail: 'priya.patel@email.com',
    candidateTitle: 'Data Scientist',
    overallScore: 86,
    skillMatches: [
      { skill: 'Python', required: true, match: 'strong', candidateLevel: 'Expert (5 years)' },
      { skill: 'Machine Learning', required: true, match: 'strong', candidateLevel: 'Advanced (4 years)' },
      { skill: 'TensorFlow/PyTorch', required: true, match: 'strong', candidateLevel: 'Advanced (3 years)' },
      { skill: 'SQL', required: true, match: 'strong', candidateLevel: 'Advanced (5 years)' },
      { skill: 'MLOps', required: false, match: 'partial', candidateLevel: 'Intermediate (1 year)' },
      { skill: 'AWS/GCP', required: false, match: 'missing', candidateLevel: 'Basic (6 months)' },
      { skill: 'NLP', required: false, match: 'strong', candidateLevel: 'Advanced (2 years)' },
    ],
    experienceMatch: 88,
    locationMatch: 70,
    salaryMatch: 82,
    aiReasoning: 'Priya has strong core ML skills with deep Python expertise and practical TensorFlow/PyTorch experience. NLP specialization is valuable. Cloud deployment and MLOps experience are limited but she shows aptitude. Would benefit from cloud training.',
    status: 'CONTACTED',
    createdAt: '2024-01-17T16:00:00Z',
  },
  {
    id: '6',
    jobTitle: 'Product Manager',
    company: 'ProductHub',
    candidateName: 'Lisa Wang',
    candidateEmail: 'lisa.wang@email.com',
    candidateTitle: 'Product Manager',
    overallScore: 82,
    skillMatches: [
      { skill: 'Product Strategy', required: true, match: 'strong', candidateLevel: 'Expert (6 years)' },
      { skill: 'Roadmapping', required: true, match: 'strong', candidateLevel: 'Advanced (5 years)' },
      { skill: 'User Research', required: true, match: 'partial', candidateLevel: 'Intermediate (3 years)' },
      { skill: 'Analytics', required: true, match: 'strong', candidateLevel: 'Advanced (4 years)' },
      { skill: 'Technical Background', required: false, match: 'partial', candidateLevel: 'Intermediate (CS degree + 2 years eng)' },
      { skill: 'B2B SaaS', required: false, match: 'strong', candidateLevel: 'Advanced (4 years)' },
      { skill: 'Agile/Scrum', required: false, match: 'strong', candidateLevel: 'Expert (6 years)' },
    ],
    experienceMatch: 85,
    locationMatch: 95,
    salaryMatch: 78,
    aiReasoning: 'Lisa has strong product management fundamentals with excellent strategy and roadmapping experience. B2B SaaS background is a perfect match. Technical background is adequate for communication with engineering. User research skills could be deeper. Salary expectations are slightly above range.',
    status: 'REJECTED',
    createdAt: '2024-01-16T13:30:00Z',
  },
];

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'NEW', label: 'New' },
  { value: 'REVIEWED', label: 'Reviewed' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'REJECTED', label: 'Rejected' },
];

const statusColors = {
  NEW: 'info',
  REVIEWED: 'warning',
  SHORTLISTED: 'success',
  CONTACTED: 'success',
  REJECTED: 'danger',
} as const;

const matchColors = {
  strong: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  partial: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  missing: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
} as const;

export default function AIMatchingPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedMatch, setSelectedMatch] = useState<AIMatchResult | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const filteredMatches = mockMatches
    .filter((match) => {
      const matchesSearch = match.jobTitle.toLowerCase().includes(search.toLowerCase()) ||
        match.company.toLowerCase().includes(search.toLowerCase()) ||
        match.candidateName.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || match.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => b.overallScore - a.overallScore);

  const columns = [
    {
      key: 'match',
      header: 'AI Match',
      render: (match: AIMatchResult) => (
        <div className="cursor-pointer" onClick={() => { setSelectedMatch(match); setShowDetail(true); }}>
          <div className="flex items-center gap-3">
            <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg',
              match.overallScore >= 90 ? 'bg-green-500' : match.overallScore >= 80 ? 'bg-blue-500' : match.overallScore >= 70 ? 'bg-yellow-500' : 'bg-red-500'
            )}>
              {match.overallScore}%
            </div>
            <div>
              <p className="font-medium text-gray-900 dark:text-white">{match.candidateName}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{match.candidateTitle}</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1">
                <Target className="w-3 h-3" />
                {match.jobTitle} at {match.company}
              </p>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'skillBreakdown',
      header: 'Skills',
      render: (match: AIMatchResult) => (
        <div className="flex flex-wrap gap-1">
          {match.skillMatches.slice(0, 5).map((sm, idx) => (
            <Badge key={idx} variant="outline" size="sm" className={matchColors[sm.match]}>
              {sm.skill} {sm.required && <span className="ml-0.5">*</span>}
            </Badge>
          ))}
          {match.skillMatches.length > 5 && (
            <Badge variant="outline" size="sm" className="bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400">
              +{match.skillMatches.length - 5}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'subScores',
      header: 'Breakdown',
      render: (match: AIMatchResult) => (
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-gray-600 dark:text-gray-400">
            <span>Experience</span>
            <span className="font-medium text-gray-900 dark:text-white">{match.experienceMatch}%</span>
          </div>
          <div className="flex justify-between text-gray-600 dark:text-gray-400">
            <span>Location</span>
            <span className="font-medium text-gray-900 dark:text-white">{match.locationMatch}%</span>
          </div>
          <div className="flex justify-between text-gray-600 dark:text-gray-400">
            <span>Salary</span>
            <span className="font-medium text-gray-900 dark:text-white">{match.salaryMatch}%</span>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (match: AIMatchResult) => (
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
      header: 'Matched',
      render: (match: AIMatchResult) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {new Date(match.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (match: AIMatchResult) => (
        <div className="flex items-center gap-1">
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="View Details" onClick={() => { setSelectedMatch(match); setShowDetail(true); }}>
            <Eye className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-green-600 dark:hover:text-green-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Shortlist" disabled={match.status === 'SHORTLISTED'}>
            <Target className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Contact Candidate">
            <MessageSquare className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Re-run Match">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Share">
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const totalMatches = mockMatches.length;
  const highMatches = mockMatches.filter(m => m.overallScore >= 90).length;
  const shortlisted = mockMatches.filter(m => m.status === 'SHORTLISTED').length;
  const avgScore = Math.round(mockMatches.reduce((sum, m) => sum + m.overallScore, 0) / totalMatches);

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
            <p className="text-gray-600 dark:text-gray-400 mt-1">Semantic candidate-job matching powered by AI</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline">
              <Download className="w-4 h-4 mr-1" />
              Export Results
            </Button>
            <Button variant="secondary">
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
                <p className="text-sm text-gray-500 dark:text-gray-400">Shortlisted</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{shortlisted}</p>
              </div>
              <Target className="w-8 h-8 text-emerald-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Avg Match Score</p>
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
                placeholder="Search matches..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <Select
              label="Status"
              options={statusOptions}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              placeholder="All Statuses"
              className="w-48"
            />
          </div>
        </Card>

        {/* Matches Table */}
        <Card variant="default" padding="none" className="overflow-hidden">
          <Table
            columns={columns}
            data={filteredMatches}
            keyExtractor={(m) => m.id}
            emptyMessage="No AI matches found"
            hoverable
            striped
          />
        </Card>

        {/* Match Detail Modal */}
        {showDetail && selectedMatch && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">{selectedMatch.candidateName}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{selectedMatch.jobTitle} at {selectedMatch.company}</p>
                </div>
                <button onClick={() => { setShowDetail(false); setSelectedMatch(null); }} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="overflow-y-auto p-6 space-y-6">
                {/* Overall Score */}
                <div className="bg-gradient-to-r from-purple-500 to-blue-500 rounded-xl p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm opacity-90">Overall AI Match Score</p>
                      <p className="text-4xl font-bold">{selectedMatch.overallScore}%</p>
                    </div>
                    <div className={clsx('w-24 h-24 rounded-full flex items-center justify-center text-2xl font-bold',
                      selectedMatch.overallScore >= 90 ? 'bg-green-400' : selectedMatch.overallScore >= 80 ? 'bg-blue-400' : selectedMatch.overallScore >= 70 ? 'bg-yellow-400' : 'bg-red-400'
                    )}>
                      {selectedMatch.overallScore}%
                    </div>
                  </div>
                </div>

                {/* Sub-scores */}
                <div className="grid grid-cols-3 gap-4">
                  <Card variant="outlined" padding="md" className="text-center">
                    <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">{selectedMatch.experienceMatch}%</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Experience Match</p>
                  </Card>
                  <Card variant="outlined" padding="md" className="text-center">
                    <p className="text-3xl font-bold text-green-600 dark:text-green-400">{selectedMatch.locationMatch}%</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Location Match</p>
                  </Card>
                  <Card variant="outlined" padding="md" className="text-center">
                    <p className="text-3xl font-bold text-orange-600 dark:text-orange-400">{selectedMatch.salaryMatch}%</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Salary Match</p>
                  </Card>
                </div>

                {/* Skills Breakdown */}
                <div>
                  <h3 className="font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                    <Zap className="w-5 h-5 text-purple-600" />
                    Skill-by-Skill Analysis
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                          <th className="pb-2 px-3">Skill</th>
                          <th className="pb-2 px-3">Required</th>
                          <th className="pb-2 px-3">Match</th>
                          <th className="pb-2 px-3">Candidate Level</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedMatch.skillMatches.map((sm, idx) => (
                          <tr key={idx} className="border-b border-gray-100 dark:border-gray-800">
                            <td className="py-2 px-3 font-medium text-gray-900 dark:text-white">{sm.skill}</td>
                            <td className="py-2 px-3">
                              {sm.required ? (
                                <Badge variant="danger" size="sm">Required</Badge>
                              ) : (
                                <Badge variant="outline" size="sm">Nice to Have</Badge>
                              )}
                            </td>
                            <td className="py-2 px-3">
                              <Badge variant="outline" size="sm" className={matchColors[sm.match]}>
                                {sm.match.charAt(0).toUpperCase() + sm.match.slice(1)}
                              </Badge>
                            </td>
                            <td className="py-2 px-3 text-gray-600 dark:text-gray-400">{sm.candidateLevel}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* AI Reasoning */}
                <div>
                  <h3 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                    <Brain className="w-5 h-5 text-purple-600" />
                    AI Reasoning
                  </h3>
                  <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 border-l-4 border-purple-500">
                    <p className="text-gray-700 dark:text-gray-300">{selectedMatch.aiReasoning}</p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <Button onClick={() => window.open(`mailto:${selectedMatch.candidateEmail}`)}>
                    <MessageSquare className="w-4 h-4 mr-1" />
                    Contact Candidate
                  </Button>
                  <Button variant="secondary" disabled={selectedMatch.status === 'SHORTLISTED'}>
                    <Target className="w-4 h-4 mr-1" />
                    {selectedMatch.status === 'SHORTLISTED' ? 'Shortlisted' : 'Shortlist'}
                  </Button>
                  <Button variant="outline">
                    <RefreshCw className="w-4 h-4 mr-1" />
                    Re-run Analysis
                  </Button>
                  <Button variant="outline">
                    <Share2 className="w-4 h-4 mr-1" />
                    Share Report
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