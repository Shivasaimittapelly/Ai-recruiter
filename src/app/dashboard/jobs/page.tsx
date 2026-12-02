'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Plus, Search, Filter, Download, Upload, MoreVertical, Briefcase, Building2, MapPin, DollarSign, Calendar, Users, Eye, Edit, Trash2 } from 'lucide-react';
import { clsx } from 'clsx';

interface Job {
  id: string;
  title: string;
  company: string;
  client: string;
  location: string;
  type: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
  experienceLevel: 'ENTRY' | 'MID' | 'SENIOR' | 'LEAD' | 'PRINCIPAL';
  salaryMin: number;
  salaryMax: number;
  currency: string;
  status: 'DRAFT' | 'OPEN' | 'PAUSED' | 'CLOSED' | 'FILLED';
  openings: number;
  applications: number;
  postedDate: string;
  deadline?: string;
}

const mockJobs: Job[] = [
  {
    id: '1',
    title: 'Senior React Developer',
    company: 'TechCorp Inc.',
    client: 'TechCorp Inc.',
    location: 'San Francisco, CA (Hybrid)',
    type: 'FULL_TIME',
    experienceLevel: 'SENIOR',
    salaryMin: 140000,
    salaryMax: 180000,
    currency: 'USD',
    status: 'OPEN',
    openings: 2,
    applications: 45,
    postedDate: '2024-01-10',
    deadline: '2024-02-10',
  },
  {
    id: '2',
    title: 'Backend Engineer (Python/Django)',
    company: 'StartupXYZ',
    client: 'StartupXYZ',
    location: 'Austin, TX (Remote)',
    type: 'FULL_TIME',
    experienceLevel: 'MID',
    salaryMin: 110000,
    salaryMax: 140000,
    currency: 'USD',
    status: 'OPEN',
    openings: 3,
    applications: 28,
    postedDate: '2024-01-12',
    deadline: '2024-02-15',
  },
  {
    id: '3',
    title: 'DevOps Engineer',
    company: 'CloudScale',
    client: 'CloudScale',
    location: 'Chicago, IL (On-site)',
    type: 'FULL_TIME',
    experienceLevel: 'SENIOR',
    salaryMin: 130000,
    salaryMax: 160000,
    currency: 'USD',
    status: 'PAUSED',
    openings: 1,
    applications: 12,
    postedDate: '2024-01-08',
    deadline: '2024-02-08',
  },
  {
    id: '4',
    title: 'Frontend Developer (Vue.js)',
    company: 'FrontendLabs',
    client: 'FrontendLabs',
    location: 'Boston, MA (Hybrid)',
    type: 'FULL_TIME',
    experienceLevel: 'MID',
    salaryMin: 100000,
    salaryMax: 130000,
    currency: 'USD',
    status: 'OPEN',
    openings: 2,
    applications: 35,
    postedDate: '2024-01-15',
    deadline: '2024-02-20',
  },
  {
    id: '5',
    title: 'Data Scientist',
    company: 'AI Innovations',
    client: 'AI Innovations',
    location: 'San Francisco, CA (Remote)',
    type: 'FULL_TIME',
    experienceLevel: 'SENIOR',
    salaryMin: 150000,
    salaryMax: 200000,
    currency: 'USD',
    status: 'DRAFT',
    openings: 1,
    applications: 0,
    postedDate: '2024-01-18',
  },
  {
    id: '6',
    title: 'Product Manager',
    company: 'ProductHub',
    client: 'ProductHub',
    location: 'New York, NY (Hybrid)',
    type: 'FULL_TIME',
    experienceLevel: 'LEAD',
    salaryMin: 160000,
    salaryMax: 220000,
    currency: 'USD',
    status: 'FILLED',
    openings: 1,
    applications: 52,
    postedDate: '2023-12-20',
    deadline: '2024-01-20',
  },
];

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'OPEN', label: 'Open' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'FILLED', label: 'Filled' },
];

const statusColors = {
  DRAFT: 'default',
  OPEN: 'success',
  PAUSED: 'warning',
  CLOSED: 'danger',
  FILLED: 'info',
} as const;

export default function JobsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState<'title' | 'postedDate' | 'applications'>('postedDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const filteredJobs = mockJobs
    .filter((job) => {
      const matchesSearch = job.title.toLowerCase().includes(search.toLowerCase()) ||
        job.company.toLowerCase().includes(search.toLowerCase()) ||
        job.location.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || job.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      const aVal = a[sortBy];
      const bVal = b[sortBy];
      // Both sort keys are strings; compare case-insensitively
      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();
      if (aStr < bStr) return sortOrder === 'asc' ? -1 : 1;
      if (aStr > bStr) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

  const formatSalary = (min: number, max: number, currency: string) => {
    const format = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(0)}k` : n.toString());
    return `${currency} ${format(min)} - ${format(max)}`;
  };

  const columns = [
    {
      key: 'job',
      header: 'Job',
      render: (job: Job) => (
        <div>
          <p className="font-medium text-gray-900 dark:text-white">{job.title}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1">
            <Building2 className="w-3 h-3" />
            {job.company}
          </p>
        </div>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      render: (job: Job) => (
        <div className="flex flex-wrap gap-2 text-sm">
          <Badge variant="outline" size="sm">{job.type.replace('_', ' ')}</Badge>
          <Badge variant="outline" size="sm">{job.experienceLevel}</Badge>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (job: Job) => (
        <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          <MapPin className="w-3.5 h-3.5" />
          {job.location}
        </div>
      ),
    },
    {
      key: 'salary',
      header: 'Salary',
      render: (job: Job) => (
        <div className="flex items-center gap-1 text-sm font-medium text-gray-900 dark:text-white">
          <DollarSign className="w-3.5 h-3.5 text-gray-400" />
          {formatSalary(job.salaryMin, job.salaryMax, job.currency)}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (job: Job) => (
        <Badge
          variant={statusColors[job.status] as any}
          dot
          size="sm"
        >
          {job.status}
        </Badge>
      ),
    },
    {
      key: 'pipeline',
      header: 'Pipeline',
      render: (job: Job) => (
        <div className="flex items-center gap-3 text-sm">
          <div className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
            <Users className="w-3.5 h-3.5" />
            <span>{job.applications} apps</span>
          </div>
          <div className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
            <Briefcase className="w-3.5 h-3.5" />
            <span>{job.openings} open</span>
          </div>
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Dates',
      render: (job: Job) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          <p className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            Posted: {new Date(job.postedDate).toLocaleDateString()}
          </p>
          {job.deadline && (
            <p className="flex items-center gap-1 text-orange-600 dark:text-orange-400">
              <Calendar className="w-3.5 h-3.5" />
              Deadline: {new Date(job.deadline).toLocaleDateString()}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (job: Job) => (
        <div className="flex items-center gap-1">
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="View">
            <Eye className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Edit">
            <Edit className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Delete">
            <Trash2 className="w-4 h-4" />
          </button>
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Jobs</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Manage job postings and openings</p>
          </div>
          <div className="flex items-center gap-2">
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
              Create Job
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
                placeholder="Search jobs..."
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
                label="Sort By"
                options={[
                  { value: 'postedDate', label: 'Posted Date' },
                  { value: 'title', label: 'Title' },
                  { value: 'applications', label: 'Applications' },
                ]}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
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

        {/* Jobs Table */}
        <Card variant="default" padding="none" className="overflow-hidden">
          <Table
            columns={columns}
            data={filteredJobs}
            keyExtractor={(j) => j.id}
            emptyMessage="No jobs found matching your criteria"
            hoverable
            striped
          />
        </Card>

        {/* Pagination */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Showing {filteredJobs.length} of {mockJobs.length} jobs
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled>Previous</Button>
            <Button variant="outline" size="sm" disabled>Next</Button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}