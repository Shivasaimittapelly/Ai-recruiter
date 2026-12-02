'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Table } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Plus, Search, Filter, Download, Calendar, User, MessageSquare, CheckCircle, AlertCircle, Clock, MoreVertical, Eye, Edit, Trash2 } from 'lucide-react';
import { clsx } from 'clsx';

interface Interview {
  id: string;
  title: string;
  candidate: string;
  candidateEmail: string;
  job: string;
  type: 'PHONE' | 'VIDEO' | 'ONSITE' | 'TECHNICAL' | 'BEHAVIORAL' | 'FINAL';
  status: 'SCHEDULED' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
  date: string;
  time: string;
  duration: number;
  interviewers: string[];
  location?: string;
  meetingLink?: string;
}

const mockInterviews: Interview[] = [
  {
    id: '1',
    title: 'Technical Interview - Senior React Developer',
    candidate: 'Sarah Chen',
    candidateEmail: 'sarah.chen@email.com',
    job: 'Senior React Developer',
    type: 'TECHNICAL',
    status: 'CONFIRMED',
    date: '2024-01-20',
    time: '10:00 AM',
    duration: 60,
    interviewers: ['John Doe', 'Mike Wilson'],
    location: 'Video Call',
    meetingLink: 'https://meet.google.com/abc-defg-hij',
  },
  {
    id: '2',
    title: 'Phone Screen - Backend Engineer',
    candidate: 'Marcus Johnson',
    candidateEmail: 'marcus.j@email.com',
    job: 'Backend Engineer (Python/Django)',
    type: 'PHONE',
    status: 'SCHEDULED',
    date: '2024-01-21',
    time: '02:00 PM',
    duration: 30,
    interviewers: ['Jane Smith'],
    location: 'Phone',
  },
  {
    id: '3',
    title: 'Final Round - Product Manager',
    candidate: 'Lisa Wang',
    candidateEmail: 'lisa.wang@email.com',
    job: 'Product Manager',
    type: 'FINAL',
    status: 'IN_PROGRESS',
    date: '2024-01-19',
    time: '11:00 AM',
    duration: 90,
    interviewers: ['David Park', 'Sarah Chen', 'Mike Wilson'],
    location: 'Conference Room A',
  },
  {
    id: '4',
    title: 'Behavioral Interview - DevOps Engineer',
    candidate: 'Emily Zhang',
    candidateEmail: 'emily.zhang@email.com',
    job: 'DevOps Engineer',
    type: 'BEHAVIORAL',
    status: 'COMPLETED',
    date: '2024-01-18',
    time: '03:00 PM',
    duration: 45,
    interviewers: ['John Doe'],
    location: 'Video Call',
    meetingLink: 'https://zoom.us/j/123456789',
  },
  {
    id: '5',
    title: 'Technical Interview - Data Scientist',
    candidate: 'Priya Patel',
    candidateEmail: 'priya.patel@email.com',
    job: 'Data Scientist - ML',
    type: 'TECHNICAL',
    status: 'CANCELLED',
    date: '2024-01-17',
    time: '10:00 AM',
    duration: 60,
    interviewers: ['David Park'],
    location: 'Video Call',
  },
  {
    id: '6',
    title: 'Onsite Interview - Frontend Developer',
    candidate: 'James Wilson',
    candidateEmail: 'james.wilson@email.com',
    job: 'Frontend Developer (Vue.js)',
    type: 'ONSITE',
    status: 'SCHEDULED',
    date: '2024-01-22',
    time: '09:00 AM',
    duration: 240,
    interviewers: ['Sarah Chen', 'Mike Wilson', 'Jane Smith'],
    location: 'Office - San Francisco',
  },
];

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'NO_SHOW', label: 'No Show' },
];

const typeOptions = [
  { value: '', label: 'All Types' },
  { value: 'PHONE', label: 'Phone' },
  { value: 'VIDEO', label: 'Video' },
  { value: 'ONSITE', label: 'Onsite' },
  { value: 'TECHNICAL', label: 'Technical' },
  { value: 'BEHAVIORAL', label: 'Behavioral' },
  { value: 'FINAL', label: 'Final' },
];

const statusColors = {
  SCHEDULED: 'info',
  CONFIRMED: 'success',
  IN_PROGRESS: 'warning',
  COMPLETED: 'success',
  CANCELLED: 'danger',
  NO_SHOW: 'default',
} as const;

const typeColors = {
  PHONE: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
  VIDEO: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
  ONSITE: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
  TECHNICAL: 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400',
  BEHAVIORAL: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400',
  FINAL: 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400',
} as const;

export default function InterviewsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const filteredInterviews = mockInterviews
    .filter((interview) => {
      const matchesSearch = interview.title.toLowerCase().includes(search.toLowerCase()) ||
        interview.candidate.toLowerCase().includes(search.toLowerCase()) ||
        interview.job.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || interview.status === statusFilter;
      const matchesType = !typeFilter || interview.type === typeFilter;
      return matchesSearch && matchesStatus && matchesType;
    });

  const columns = [
    {
      key: 'interview',
      header: 'Interview',
      render: (interview: Interview) => (
        <div>
          <p className="font-medium text-gray-900 dark:text-white">{interview.title}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1">
            <User className="w-3.5 h-3.5" />
            {interview.candidate} • {interview.job}
          </p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (interview: Interview) => (
        <Badge
          variant="outline"
          size="sm"
          className={typeColors[interview.type]}
        >
          {interview.type}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (interview: Interview) => (
        <Badge
          variant={statusColors[interview.status] as any}
          dot
          size="sm"
        >
          {interview.status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'datetime',
      header: 'Date & Time',
      render: (interview: Interview) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          <p className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {new Date(interview.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
          </p>
          <p className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {interview.time} ({interview.duration} min)
          </p>
        </div>
      ),
    },
    {
      key: 'interviewers',
      header: 'Interviewers',
      render: (interview: Interview) => (
        <div className="flex flex-wrap gap-1">
          {interview.interviewers.slice(0, 2).map((name, idx) => (
            <span key={idx} className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-1">
              <User className="w-3 h-3" />
              {name}
            </span>
          ))}
          {interview.interviewers.length > 2 && (
            <span className="text-sm text-gray-500 dark:text-gray-400">+{interview.interviewers.length - 2}</span>
          )}
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location / Link',
      render: (interview: Interview) => (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {interview.meetingLink ? (
            <a href={interview.meetingLink} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
              <MessageSquare className="w-3.5 h-3.5" />
              Join Meeting
            </a>
          ) : (
            <span className="flex items-center gap-1">
              <MessageSquare className="w-3.5 h-3.5" />
              {interview.location}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (interview: Interview) => (
        <div className="flex items-center gap-1">
          <button className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="View">
            <Eye className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Edit">
            <Edit className="w-4 h-4" />
          </button>
          {interview.status === 'SCHEDULED' && (
            <button className="p-1.5 text-gray-400 hover:text-green-600 dark:hover:text-green-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Confirm">
              <CheckCircle className="w-4 h-4" />
            </button>
          )}
          <button className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Cancel">
            <AlertCircle className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="More options">
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const todayInterviews = mockInterviews.filter(i => i.date === '2024-01-19').length;
  const upcomingInterviews = mockInterviews.filter(i => ['SCHEDULED', 'CONFIRMED'].includes(i.status)).length;
  const completedInterviews = mockInterviews.filter(i => i.status === 'COMPLETED').length;
  const cancelledInterviews = mockInterviews.filter(i => i.status === 'CANCELLED').length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Interviews</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Schedule and manage candidate interviews</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline">
              <Download className="w-4 h-4 mr-1" />
              Export
            </Button>
            <Button>
              <Plus className="w-4 h-4 mr-1" />
              Schedule Interview
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Today</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{todayInterviews}</p>
              </div>
              <Calendar className="w-8 h-8 text-blue-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Upcoming</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{upcomingInterviews}</p>
              </div>
              <Clock className="w-8 h-8 text-green-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Completed</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{completedInterviews}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-emerald-600" />
            </div>
          </Card>
          <Card variant="outlined" padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Cancelled</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{cancelledInterviews}</p>
              </div>
              <AlertCircle className="w-8 h-8 text-red-600" />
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
                placeholder="Search interviews..."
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
                label="Type"
                options={typeOptions}
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                placeholder="All Types"
                className="w-40"
              />
            </div>
          </div>
        </Card>

        {/* Interviews Table */}
        <Card variant="default" padding="none" className="overflow-hidden">
          <Table
            columns={columns}
            data={filteredInterviews}
            keyExtractor={(i) => i.id}
            emptyMessage="No interviews found matching your criteria"
            hoverable
            striped
          />
        </Card>
      </div>
    </DashboardLayout>
  );
}