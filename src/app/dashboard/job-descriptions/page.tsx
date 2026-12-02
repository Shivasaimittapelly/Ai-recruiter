'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Plus, Search, Filter, Download, FileText, Brain, Eye, Edit, Trash2, Copy, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';

interface JobDescription {
  id: string;
  title: string;
  company: string;
  department: string;
  status: 'DRAFT' | 'REVIEW' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
  version: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  aiGenerated: boolean;
  matchScore?: number;
}

const mockJDs: JobDescription[] = [
  {
    id: '1',
    title: 'Senior React Developer',
    company: 'TechCorp Inc.',
    department: 'Engineering',
    status: 'APPROVED',
    version: 'v2.1',
    createdBy: 'John Doe',
    createdAt: '2024-01-10',
    updatedAt: '2024-01-15',
    aiGenerated: true,
    matchScore: 92,
  },
  {
    id: '2',
    title: 'Backend Engineer (Python/Django)',
    company: 'StartupXYZ',
    department: 'Engineering',
    status: 'PUBLISHED',
    version: 'v1.0',
    createdBy: 'Jane Smith',
    createdAt: '2024-01-12',
    updatedAt: '2024-01-12',
    aiGenerated: false,
  },
  {
    id: '3',
    title: 'DevOps Engineer',
    company: 'CloudScale',
    department: 'Infrastructure',
    status: 'REVIEW',
    version: 'v1.3',
    createdBy: 'Mike Wilson',
    createdAt: '2024-01-08',
    updatedAt: '2024-01-14',
    aiGenerated: true,
    matchScore: 87,
  },
  {
    id: '4',
    title: 'Frontend Developer (Vue.js)',
    company: 'FrontendLabs',
    department: 'Engineering',
    status: 'DRAFT',
    version: 'v0.5',
    createdBy: 'Sarah Chen',
    createdAt: '2024-01-18',
    updatedAt: '2024-01-18',
    aiGenerated: true,
  },
  {
    id: '5',
    title: 'Data Scientist - ML',
    company: 'AI Innovations',
    department: 'Data Science',
    status: 'APPROVED',
    version: 'v1.0',
    createdBy: 'David Park',
    createdAt: '2024-01-05',
    updatedAt: '2024-01-10',
    aiGenerated: false,
    matchScore: 95,
  },
  {
    id: '6',
    title: 'Product Manager',
    company: 'ProductHub',
    department: 'Product',
    status: 'ARCHIVED',
    version: 'v3.0',
    createdBy: 'Lisa Wang',
    createdAt: '2023-12-20',
    updatedAt: '2024-01-02',
    aiGenerated: false,
  },
];

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'REVIEW', label: 'In Review' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const statusColors = {
  DRAFT: 'default',
  REVIEW: 'warning',
  APPROVED: 'success',
  PUBLISHED: 'info',
  ARCHIVED: 'danger',
} as const;

export default function JobDescriptionsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const filteredJDs = mockJDs
    .filter((jd) => {
      const matchesSearch = jd.title.toLowerCase().includes(search.toLowerCase()) ||
        jd.company.toLowerCase().includes(search.toLowerCase()) ||
        jd.department.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || jd.status === statusFilter;
      return matchesSearch && matchesStatus;
    });

  const columns = [
    {
      key: 'jd',
      header: 'Job Description',
      render: (jd: JobDescription) => (
        <div>
          <div className="flex items-center gap-2">
            <p className="font-medium text-gray-900 dark:text-white">{jd.title}</p>
            {jd.aiGenerated && (
              <Brain className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            )}
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" />
            {jd.company} • {jd.department}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Version: {jd.version}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (jd: JobDescription) => (
        <Badge
          variant={statusColors[jd.status] as any}
          dot
          size="sm"
        >
          {jd.status}
        </Badge>
      ),
    },
    {
      key: 'matchScore',
      header: 'AI Match Score',
      render: (jd: JobDescription) => {
        if (!jd.matchScore) return <span className="text-gray-400 dark:text-gray-500">—</span>;
        const color = jd.matchScore >= 90 ? 'text-green-600 dark:text-green-400' : jd.matchScore >= 75 ? 'text-yellow-600 dark:text-yellow-400' : 'text-red-600 dark:text-red-400';
        return (
          <div className="flex items-center gap-2">
            <span className={clsx('font-medium', color)}>{jd.matchScore}%</span>
            <div className="w-24 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div
                className={clsx('h-full rounded-full', color.replace('text-', 'bg-'))}
                style={{ width: `${jd.matchScore}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'author',
      header: 'Created By',
      render: (jd: JobDescription) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">{jd.createdBy}</div>
      ),
    },
    {
      key: 'dates',
      header: 'Dates',
      render: (jd: JobDescription) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          <p>Created: {new Date(jd.createdAt).toLocaleDateString()}</p>
          <p>Updated: {new Date(jd.updatedAt).toLocaleDateString()}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (jd: JobDescription) => (
        <div className="flex items-center gap-1">
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="View">
            <Eye className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Edit">
            <Edit className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-green-600 dark:hover:text-green-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Duplicate">
            <Copy className="w-4 h-4" />
          </button>
          {jd.status === 'DRAFT' && (
            <button className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Delete">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Job Descriptions</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Create and manage job descriptions with AI assistance</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline">
              <Download className="w-4 h-4 mr-1" />
              Export
            </Button>
            <Button>
              <Plus className="w-4 h-4 mr-1" />
              Create JD
            </Button>
            <Button variant="secondary">
              <Brain className="w-4 h-4 mr-1" />
              AI Generate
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
                placeholder="Search job descriptions..."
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

        {/* Job Descriptions Table */}
        <Card variant="default" padding="none" className="overflow-hidden">
          <Table
            columns={columns}
            data={filteredJDs}
            keyExtractor={(j) => j.id}
            emptyMessage="No job descriptions found"
            hoverable
            striped
          />
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Total JDs</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{mockJDs.length}</p>
              </div>
              <FileText className="w-8 h-8 text-gray-400" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">AI Generated</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{mockJDs.filter(j => j.aiGenerated).length}</p>
              </div>
              <Brain className="w-8 h-8 text-purple-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Published</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{mockJDs.filter(j => j.status === 'PUBLISHED').length}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">In Review</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{mockJDs.filter(j => j.status === 'REVIEW').length}</p>
              </div>
              <Clock className="w-8 h-8 text-yellow-600" />
            </div>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}