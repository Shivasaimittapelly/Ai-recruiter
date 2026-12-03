'use client';

import { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Loader2, AlertCircle, RefreshCw, Inbox } from 'lucide-react';
import { clsx } from 'clsx';
import {
  UserPlus,
  Briefcase,
  Target,
  Building2,
  Clock,
} from 'lucide-react';

interface ActivityItem {
  id: string;
  type: 'candidate' | 'job' | 'match' | 'client';
  title: string;
  description: string;
  time: string;
  status?: string;
}

const typeIcons = {
  candidate: UserPlus,
  job: Briefcase,
  match: Target,
  client: Building2,
};

const typeColors = {
  candidate: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
  job: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
  match: 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400',
  client: 'bg-teal-100 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400',
};

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function RecentActivity() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchActivity = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/dashboard', { credentials: 'include' });
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }
        throw new Error(`Failed to load activity (${res.status})`);
      }
      const data = await res.json();
      setActivities(data.activities || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong loading activity');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivity();
  }, []);

  return (
    <Card variant="default" padding="none" className="overflow-hidden">
      <CardHeader className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <CardTitle>Recent Activity</CardTitle>
          <button
            onClick={fetchActivity}
            className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label="Refresh activity"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {loading && (
          <div className="flex items-center justify-center py-12 text-gray-500 dark:text-gray-400">
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
            Loading activity...
          </div>
        )}
        {!loading && error && (
          <div className="flex items-center gap-3 px-6 py-8 text-red-600 dark:text-red-400">
            <AlertCircle className="w-5 h-5" />
            <span>{error}</span>
            <button
              onClick={fetchActivity}
              className="ml-auto text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Try again
            </button>
          </div>
        )}
        {!loading && !error && activities.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-gray-500 dark:text-gray-400">
            <Inbox className="w-10 h-10 mb-3 text-gray-300 dark:text-gray-600" />
            <p className="text-sm">No activity yet. Add candidates, job descriptions, or run AI matching to see activity here.</p>
          </div>
        )}
        {!loading && !error && activities.length > 0 && (
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {activities.map((activity) => {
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
                        {formatRelativeTime(activity.time)}
                      </span>
                      {activity.status && (
                        <Badge variant="outline" size="sm">{activity.status}</Badge>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
