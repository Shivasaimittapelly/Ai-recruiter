'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Plus, Search, Filter, Download, Upload, MoreVertical, Mail, Phone, Linkedin, MapPin, Briefcase } from 'lucide-react';
import { clsx } from 'clsx';

interface Candidate {
  id: string;
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  experienceYears: number;
  primarySkill: string;
  skills: string[];
  company: string;
  status: 'NEW' | 'SCREENING' | 'TECHNICAL' | 'FINAL' | 'OFFER' | 'HIRED' | 'REJECTED';
  avatar?: string;
  dateAdded: string;
}

const mockCandidates: Candidate[] = [
  {
    id: '1',
    name: 'Sarah Chen',
    title: 'Senior React Developer',
    email: 'sarah.chen@email.com',
    phone: '+1 (555) 123-4567',
    location: 'San Francisco, CA',
    experienceYears: 6,
    primarySkill: 'React',
    skills: ['React', 'TypeScript', 'Next.js', 'Node.js', 'GraphQL', 'AWS'],
    company: 'TechCorp Inc.',
    status: 'TECHNICAL',
    dateAdded: '2024-01-15',
  },
  {
    id: '2',
    name: 'Marcus Johnson',
    title: 'Backend Engineer',
    email: 'marcus.j@email.com',
    phone: '+1 (555) 234-5678',
    location: 'Austin, TX',
    experienceYears: 5,
    primarySkill: 'Python',
    skills: ['Python', 'Django', 'PostgreSQL', 'Docker', 'Kubernetes', 'AWS'],
    company: 'StartupXYZ',
    status: 'SCREENING',
    dateAdded: '2024-01-14',
  },
  {
    id: '3',
    name: 'David Park',
    title: 'Senior Python Developer',
    email: 'david.park@email.com',
    phone: '+1 (555) 345-6789',
    location: 'Seattle, WA',
    experienceYears: 7,
    primarySkill: 'Python',
    skills: ['Python', 'FastAPI', 'PostgreSQL', 'Redis', 'Celery', 'GCP'],
    company: 'DataFlow Inc.',
    status: 'SCREENING',
    dateAdded: '2024-01-13',
  },
  {
    id: '4',
    name: 'Lisa Wang',
    title: 'Product Manager',
    email: 'lisa.wang@email.com',
    phone: '+1 (555) 456-7890',
    location: 'New York, NY',
    experienceYears: 4,
    primarySkill: 'Product Management',
    skills: ['Product Strategy', 'Analytics', 'SQL', 'Figma', 'Jira', 'A/B Testing'],
    company: 'ProductHub',
    status: 'FINAL',
    dateAdded: '2024-01-12',
  },
  {
    id: '5',
    name: 'Alex Rivera',
    title: 'Full Stack Developer',
    email: 'alex.rivera@email.com',
    phone: '+1 (555) 567-8901',
    location: 'Denver, CO',
    experienceYears: 3,
    primarySkill: 'JavaScript',
    skills: ['JavaScript', 'React', 'Node.js', 'MongoDB', 'Express', 'TypeScript'],
    company: 'WebApps Co.',
    status: 'OFFER',
    dateAdded: '2024-01-11',
  },
  {
    id: '6',
    name: 'Emily Zhang',
    title: 'DevOps Engineer',
    email: 'emily.zhang@email.com',
    phone: '+1 (555) 678-9012',
    location: 'Chicago, IL',
    experienceYears: 5,
    primarySkill: 'DevOps',
    skills: ['AWS', 'Terraform', 'Kubernetes', 'CI/CD', 'Prometheus', 'Grafana'],
    company: 'CloudScale',
    status: 'NEW',
    dateAdded: '2024-01-10',
  },
  {
    id: '7',
    name: 'James Wilson',
    title: 'Frontend Developer',
    email: 'james.wilson@email.com',
    phone: '+1 (555) 789-0123',
    location: 'Boston, MA',
    experienceYears: 2,
    primarySkill: 'Vue.js',
    skills: ['Vue.js', 'Nuxt.js', 'TypeScript', 'Tailwind', 'Pinia', 'Vite'],
    company: 'FrontendLabs',
    status: 'SCREENING',
    dateAdded: '2024-01-09',
  },
  {
    id: '8',
    name: 'Priya Patel',
    title: 'Data Scientist',
    email: 'priya.patel@email.com',
    phone: '+1 (555) 890-1234',
    location: 'San Francisco, CA',
    experienceYears: 4,
    primarySkill: 'Machine Learning',
    skills: ['Python', 'TensorFlow', 'PyTorch', 'Pandas', 'Scikit-learn', 'SQL'],
    company: 'AI Innovations',
    status: 'TECHNICAL',
    dateAdded: '2024-01-08',
  },
];

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'NEW', label: 'New' },
  { value: 'SCREENING', label: 'Screening' },
  { value: 'TECHNICAL', label: 'Technical' },
  { value: 'FINAL', label: 'Final' },
  { value: 'OFFER', label: 'Offer' },
  { value: 'HIRED', label: 'Hired' },
  { value: 'REJECTED', label: 'Rejected' },
];

const statusColors = {
  NEW: 'default',
  SCREENING: 'info',
  TECHNICAL: 'warning',
  FINAL: 'info',
  OFFER: 'success',
  HIRED: 'success',
  REJECTED: 'danger',
} as const;

export default function CandidatesPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'dateAdded' | 'experienceYears'>('dateAdded');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const filteredCandidates = mockCandidates
    .filter((candidate) => {
      const matchesSearch = candidate.name.toLowerCase().includes(search.toLowerCase()) ||
        candidate.title.toLowerCase().includes(search.toLowerCase()) ||
        candidate.primarySkill.toLowerCase().includes(search.toLowerCase()) ||
        candidate.skills.some(s => s.toLowerCase().includes(search.toLowerCase())) ||
        candidate.company.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || candidate.status === statusFilter;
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

  const columns = [
    {
      key: 'candidate',
      header: 'Candidate',
      render: (candidate: Candidate) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
            <span className="text-sm font-medium text-blue-600 dark:text-blue-400">
              {candidate.name.split(' ').map(n => n[0]).join('')}
            </span>
          </div>
          <div>
            <p className="font-medium text-gray-900 dark:text-white">{candidate.name}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">{candidate.title}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'skills',
      header: 'Skills',
      render: (candidate: Candidate) => (
        <div className="flex flex-wrap gap-1">
          <Badge variant="outline" size="sm">{candidate.primarySkill}</Badge>
          {candidate.skills.slice(0, 3).map((skill) => (
            <Badge key={skill} variant="outline" size="sm" className="bg-gray-50 dark:bg-gray-800">{skill}</Badge>
          ))}
          {candidate.skills.length > 3 && (
            <Badge variant="outline" size="sm" className="bg-gray-50 dark:bg-gray-800">+{candidate.skills.length - 3}</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'experience',
      header: 'Experience',
      render: (candidate: Candidate) => (
        <div className="flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-gray-400" />
          <span>{candidate.experienceYears} years</span>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (candidate: Candidate) => (
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-gray-400" />
          <span>{candidate.location}</span>
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      render: (candidate: Candidate) => candidate.company,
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
          {candidate.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (candidate: Candidate) => (
        <div className="flex items-center gap-2">
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Email">
            <Mail className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-green-600 dark:hover:text-green-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Call">
            <Phone className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="LinkedIn">
            <Linkedin className="w-4 h-4" />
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Candidates</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Manage and track all candidates</p>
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
                placeholder="Search candidates..."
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
                className="w-48"
              />
              <Select
                label="Sort By"
                options={[
                  { value: 'dateAdded', label: 'Date Added' },
                  { value: 'name', label: 'Name' },
                  { value: 'experienceYears', label: 'Experience' },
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

        {/* Candidates Table */}
        <Card variant="default" padding="none" className="overflow-hidden">
          <Table
            columns={columns}
            data={filteredCandidates}
            keyExtractor={(c) => c.id}
            emptyMessage="No candidates found matching your criteria"
            hoverable
            striped
          />
        </Card>

        {/* Pagination */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Showing {filteredCandidates.length} of {mockCandidates.length} candidates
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