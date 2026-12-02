'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { clsx } from 'clsx';
import {
  UserPlus,
  Briefcase,
  Calendar,
  Target,
  FileText,
  Building2,
  Clock,
  MoreHorizontal,
} from 'lucide-react';

interface ActivityItem {
  id: string;
  type: 'candidate' | 'job' | 'interview' | 'match' | 'jd' | 'client';
  title: string;
  description: string;
  time: string;
  status?: string;
}

const activities: ActivityItem[] = [
  {
    id: '1',
    type: 'candidate',
    title: 'New candidate added',
    description: 'Sarah Chen added to Senior React Developer pipeline',
    time: '10 minutes ago',
    status: 'NEW',
  },
  {
    id: '2',
    type: 'interview',
    title: 'Interview scheduled',
    description: 'Technical interview with Marcus Johnson for Backend Engineer role',
    time: '35 minutes ago',
    status: 'SCHEDULED',
  },
  {
    id: '3',
    type: 'match',
    title: 'High match found',
    description: 'David Park matched 92% for Senior Python Developer position',
    time: '1 hour ago',
    status: 'MATCHED',
  },
  {
    id: '4',
    type: 'job',
    title: 'New job posted',
    description: 'Frontend Developer (React/TypeScript) posted to job boards',
    time: '2 hours ago',
    status: 'OPEN',
  },
  {
    id: '5',
    type: 'jd',
    title: 'Job description approved',
    description: 'DevOps Engineer JD approved by Engineering Manager',
    time: '3 hours ago',
    status: 'APPROVED',
  },
  {
    id: '6',
    type: 'client',
    title: 'New client onboarded',
    description: 'TechCorp Inc. added as new client with 3 open positions',
    time: '5 hours ago',
    status: 'ACTIVE',
  },
  {
    id: '7',
    type: 'interview',
    title: 'Interview completed',
    description: 'Final round interview with Lisa Wang for Product Manager role',
    time: 'Yesterday',
    status: 'COMPLETED',
  },
  {
    id: '8',
    type: 'candidate',
    title: 'Candidate moved to offer',
    description: 'Alex Rivera moved to offer stage for Full Stack Developer',
    time: 'Yesterday',
    status: 'OFFER',
  },
];

const typeIcons = {
  candidate: UserPlus,
  job: Briefcase,
  interview: Calendar,
  match: Target,
  jd: FileText,
  client: Building2,
};

const typeColors = {
  candidate: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
  job: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
  interview: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
  match: 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400',
  jd: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400',
  client: 'bg-teal-100 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400',
};

export function RecentActivity() {
  return (
    <Card variant="default" padding="none" className="overflow-hidden">
      <CardHeader className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <CardTitle>Recent Activity</CardTitle>
          <Button variant="ghost" size="sm">View All</Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="divide-y divide-gray-200 dark:divide-gray-700">
          {activities.map((activity, index) => {
            const Icon = typeIcons[activity.type];
            return (
              <div
                key={activity.id}
                className="px-6 py-4 flex items-start gap-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
              >
                <div className={clsx('p-2 rounded-lg flex-shrink-0 mt-0.5', typeColors[activity.type])}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 dark:text-white text-sm">{activity.title}</p>
                  <p className="text-gray-600 dark:text-gray-400 text-sm mt-0.5">{activity.description}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {activity.time}
                    </span>
                    {activity.status && (
                      <Badge variant="outline" size="sm">{activity.status}</Badge>
                    )}
                  </div>
                </div>
                <button className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}