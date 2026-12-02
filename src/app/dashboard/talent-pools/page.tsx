'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Plus, Search, Filter, Download, Users, UserPlus, UserMinus, FolderPlus, MoreVertical, Eye, Edit, Trash2, ChevronRight, Settings } from 'lucide-react';
import { clsx } from 'clsx';

interface TalentPool {
  id: string;
  name: string;
  description: string;
  type: 'SKILL_BASED' | 'ROLE_BASED' | 'COMPANY_BASED' | 'LOCATION_BASED' | 'CUSTOM';
  candidateCount: number;
  isPublic: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
}

const mockTalentPools: TalentPool[] = [
  {
    id: '1',
    name: 'Senior React Developers',
    description: 'Experienced React developers with 5+ years in TypeScript, Next.js, and modern frontend architecture',
    type: 'SKILL_BASED',
    candidateCount: 24,
    isPublic: true,
    createdBy: 'John Doe',
    createdAt: '2024-01-10',
    updatedAt: '2024-01-20',
    tags: ['React', 'TypeScript', 'Next.js', 'Frontend'],
  },
  {
    id: '2',
    name: 'Python Backend Engineers',
    description: 'Backend engineers specializing in Python, Django, FastAPI with cloud experience',
    type: 'SKILL_BASED',
    candidateCount: 18,
    isPublic: true,
    createdBy: 'Jane Smith',
    createdAt: '2024-01-12',
    updatedAt: '2024-01-18',
    tags: ['Python', 'Django', 'FastAPI', 'Backend'],
  },
  {
    id: '3',
    name: 'DevOps & Cloud Engineers',
    description: 'Infrastructure and DevOps professionals with AWS, Kubernetes, Terraform expertise',
    type: 'SKILL_BASED',
    candidateCount: 12,
    isPublic: false,
    createdBy: 'Mike Wilson',
    createdAt: '2024-01-08',
    updatedAt: '2024-01-15',
    tags: ['AWS', 'Kubernetes', 'Terraform', 'DevOps'],
  },
  {
    id: '4',
    name: 'Product Managers - Tech',
    description: 'Technical product managers with experience in B2B SaaS and platform products',
    type: 'ROLE_BASED',
    candidateCount: 8,
    isPublic: true,
    createdBy: 'Sarah Chen',
    createdAt: '2024-01-05',
    updatedAt: '2024-01-10',
    tags: ['Product Management', 'SaaS', 'B2B', 'Technical'],
  },
  {
    id: '5',
    name: 'Bay Area Talent Pool',
    description: 'Candidates located in or willing to relocate to San Francisco Bay Area',
    type: 'LOCATION_BASED',
    candidateCount: 45,
    isPublic: true,
    createdBy: 'David Park',
    createdAt: '2024-01-02',
    updatedAt: '2024-01-22',
    tags: ['San Francisco', 'Bay Area', 'Remote', 'Hybrid'],
  },
  {
    id: '6',
    name: 'TechCorp Alumni',
    description: 'Former TechCorp Inc. employees and contractors for potential rehire',
    type: 'COMPANY_BASED',
    candidateCount: 32,
    isPublic: false,
    createdBy: 'Lisa Wang',
    createdAt: '2023-12-20',
    updatedAt: '2024-01-05',
    tags: ['TechCorp', 'Alumni', 'Rehire', 'Enterprise'],
  },
];

const typeOptions = [
  { value: '', label: 'All Types' },
  { value: 'SKILL_BASED', label: 'Skill Based' },
  { value: 'ROLE_BASED', label: 'Role Based' },
  { value: 'COMPANY_BASED', label: 'Company Based' },
  { value: 'LOCATION_BASED', label: 'Location Based' },
  { value: 'CUSTOM', label: 'Custom' },
];

const typeColors = {
  SKILL_BASED: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
  ROLE_BASED: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
  COMPANY_BASED: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
  LOCATION_BASED: 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400',
  CUSTOM: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
} as const;

interface CandidateInPool {
  id: string;
  name: string;
  title: string;
  email: string;
  skills: string[];
  matchScore?: number;
  addedDate: string;
  status: 'ACTIVE' | 'ENGAGED' | 'ARCHIVED';
}

const mockPoolCandidates: Record<string, CandidateInPool[]> = {
  '1': [
    { id: '1', name: 'Sarah Chen', title: 'Senior React Developer', email: 'sarah.chen@email.com', skills: ['React', 'TypeScript', 'Next.js', 'Node.js', 'GraphQL'], matchScore: 92, addedDate: '2024-01-15', status: 'ACTIVE' },
    { id: '2', name: 'Alex Rivera', title: 'Full Stack Developer', email: 'alex.rivera@email.com', skills: ['React', 'Node.js', 'TypeScript', 'MongoDB', 'Express'], matchScore: 88, addedDate: '2024-01-14', status: 'ACTIVE' },
    { id: '3', name: 'James Wilson', title: 'Frontend Developer', email: 'james.wilson@email.com', skills: ['Vue.js', 'React', 'TypeScript', 'Tailwind', 'Vite'], matchScore: 78, addedDate: '2024-01-10', status: 'ENGAGED' },
  ],
  '2': [
    { id: '4', name: 'Marcus Johnson', title: 'Backend Engineer', email: 'marcus.j@email.com', skills: ['Python', 'Django', 'PostgreSQL', 'Docker', 'Kubernetes'], matchScore: 88, addedDate: '2024-01-14', status: 'ACTIVE' },
    { id: '5', name: 'David Park', title: 'Senior Python Developer', email: 'david.park@email.com', skills: ['Python', 'FastAPI', 'PostgreSQL', 'Redis', 'GCP'], matchScore: 95, addedDate: '2024-01-13', status: 'ACTIVE' },
  ],
  '3': [
    { id: '6', name: 'Emily Zhang', title: 'DevOps Engineer', email: 'emily.zhang@email.com', skills: ['AWS', 'Terraform', 'Kubernetes', 'CI/CD', 'Prometheus'], matchScore: 87, addedDate: '2024-01-10', status: 'ACTIVE' },
  ],
};

export default function TalentPoolsPage() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [selectedPool, setSelectedPool] = useState<TalentPool | null>(null);
  const [showCandidates, setShowCandidates] = useState(false);

  const filteredPools = mockTalentPools
    .filter((pool) => {
      const matchesSearch = pool.name.toLowerCase().includes(search.toLowerCase()) ||
        pool.description.toLowerCase().includes(search.toLowerCase()) ||
        pool.tags.some(t => t.toLowerCase().includes(search.toLowerCase()));
      const matchesType = !typeFilter || pool.type === typeFilter;
      return matchesSearch && matchesType;
    });

  const columns = [
    {
      key: 'pool',
      header: 'Talent Pool',
      render: (pool: TalentPool) => (
        <div className="cursor-pointer" onClick={() => { setSelectedPool(pool); setShowCandidates(true); }}>
          <div className="flex items-center gap-2">
            <p className="font-medium text-gray-900 dark:text-white">{pool.name}</p>
            <Badge variant="outline" size="sm" className={typeColors[pool.type]}>{pool.type.replace('_', ' ')}</Badge>
            {!pool.isPublic && (
              <span className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1">
                <Settings className="w-3 h-3" />
                Private
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">{pool.description}</p>
          <div className="flex flex-wrap gap-1 mt-2">
            {pool.tags.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="outline" size="sm">{tag}</Badge>
            ))}
            {pool.tags.length > 3 && (
              <Badge variant="outline" size="sm">+{pool.tags.length - 3}</Badge>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'count',
      header: 'Candidates',
      render: (pool: TalentPool) => (
        <div className="text-center">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{pool.candidateCount}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">members</p>
        </div>
      ),
    },
    {
      key: 'visibility',
      header: 'Visibility',
      render: (pool: TalentPool) => (
        <Badge variant={pool.isPublic ? 'success' : 'default'} size="sm" dot>
          {pool.isPublic ? 'Public' : 'Private'}
        </Badge>
      ),
    },
    {
      key: 'creator',
      header: 'Created By',
      render: (pool: TalentPool) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">{pool.createdBy}</div>
      ),
    },
    {
      key: 'dates',
      header: 'Dates',
      render: (pool: TalentPool) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          <p>Created: {new Date(pool.createdAt).toLocaleDateString()}</p>
          <p>Updated: {new Date(pool.updatedAt).toLocaleDateString()}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (pool: TalentPool) => (
        <div className="flex items-center gap-1">
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="View Candidates" onClick={() => { setSelectedPool(pool); setShowCandidates(true); }}>
            <Users className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Add Candidates">
            <UserPlus className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Edit Pool">
            <Edit className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Settings">
            <Settings className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Delete">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const poolColumns = [
    {
      key: 'candidate',
      header: 'Candidate',
      render: (candidate: CandidateInPool) => (
        <div>
          <p className="font-medium text-gray-900 dark:text-white">{candidate.name}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">{candidate.title}</p>
          <p className="text-xs text-gray-400 dark:text-gray-500">{candidate.email}</p>
        </div>
      ),
    },
    {
      key: 'skills',
      header: 'Skills',
      render: (candidate: CandidateInPool) => (
        <div className="flex flex-wrap gap-1">
          {candidate.skills.slice(0, 4).map((skill) => (
            <Badge key={skill} variant="outline" size="sm">{skill}</Badge>
          ))}
          {candidate.skills.length > 4 && (
            <Badge variant="outline" size="sm">+{candidate.skills.length - 4}</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'matchScore',
      header: 'Match Score',
      render: (candidate: CandidateInPool) => {
        if (!candidate.matchScore) return <span className="text-gray-400 dark:text-gray-500">—</span>;
        const color = candidate.matchScore >= 90 ? 'text-green-600 dark:text-green-400' : candidate.matchScore >= 80 ? 'text-yellow-600 dark:text-yellow-400' : 'text-orange-600 dark:text-orange-400';
        return <span className={clsx('font-medium', color)}>{candidate.matchScore}%</span>;
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (candidate: CandidateInPool) => (
        <Badge
          variant={candidate.status === 'ACTIVE' ? 'success' : candidate.status === 'ENGAGED' ? 'warning' : 'default'}
          dot
          size="sm"
        >
          {candidate.status}
        </Badge>
      ),
    },
    {
      key: 'addedDate',
      header: 'Added',
      render: (candidate: CandidateInPool) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {new Date(candidate.addedDate).toLocaleDateString()}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (candidate: CandidateInPool) => (
        <div className="flex items-center gap-1">
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="View">
            <Eye className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-green-600 dark:hover:text-green-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Engage">
            <ChevronRight className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Remove">
            <UserMinus className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const totalCandidates = mockTalentPools.reduce((sum, p) => sum + p.candidateCount, 0);
  const publicPools = mockTalentPools.filter(p => p.isPublic).length;
  const privatePools = mockTalentPools.filter(p => !p.isPublic).length;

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
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{mockTalentPools.length}</p>
              </div>
              <FolderPlus className="w-8 h-8 text-blue-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Total Candidates</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalCandidates}</p>
              </div>
              <Users className="w-8 h-8 text-green-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Public Pools</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{publicPools}</p>
              </div>
              <Users className="w-8 h-8 text-emerald-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Private Pools</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{privatePools}</p>
              </div>
              <Settings className="w-8 h-8 text-purple-600" />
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
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <Select
              label="Type"
              options={typeOptions}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              placeholder="All Types"
              className="w-48"
            />
          </div>
        </Card>

        {/* Talent Pools Table */}
        <Card variant="default" padding="none" className="overflow-hidden">
          <Table
            columns={columns}
            data={filteredPools}
            keyExtractor={(p) => p.id}
            emptyMessage="No talent pools found matching your criteria"
            hoverable
            striped
          />
        </Card>

        {/* Pool Candidates Modal/Detail */}
        {showCandidates && selectedPool && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">{selectedPool.name}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{selectedPool.candidateCount} candidates</p>
                </div>
                <button onClick={() => { setShowCandidates(false); setSelectedPool(null); }} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="overflow-y-auto flex-1">
                <Card variant="default" padding="none" className="m-4">
                  <Table
                    columns={poolColumns}
                    data={mockPoolCandidates[selectedPool.id] || []}
                    keyExtractor={(c) => c.id}
                    emptyMessage="No candidates in this pool"
                    hoverable
                    striped
                  />
                </Card>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}