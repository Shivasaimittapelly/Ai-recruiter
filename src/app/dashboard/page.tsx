'use client';

import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatsGrid } from '@/components/dashboard/StatsCards';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Plus, Upload, Filter, Target, Loader2 } from 'lucide-react';

interface PipelineStats {
  totalCandidates: number;
  activeCandidates: number;
  placedCandidates: number;
  totalJobDescriptions: number;
  openJobDescriptions: number;
  totalClients: number;
  totalMatches: number;
  highMatches: number;
  completedMatches: number;
  totalSubmissions: number;
  totalTalentPools: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<PipelineStats | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch('/api/dashboard', { credentials: 'include' });
        if (!res.ok) {
          if (res.status === 401) {
            window.location.href = '/login';
            return;
          }
          return;
        }
        const data = await res.json();
        setStats(data.stats || null);
      } catch {
        // StatsGrid already surfaces load errors; pipeline silently falls back to zeros
      }
    };
    fetchStats();
  }, []);

  const pipeline = stats
    ? [
        { stage: 'Active Candidates', count: stats.activeCandidates, color: 'bg-gray-500' },
        { stage: 'Placed', count: stats.placedCandidates, color: 'bg-emerald-500' },
        { stage: 'Job Descriptions', count: stats.totalJobDescriptions, color: 'bg-blue-500' },
        { stage: 'AI Matches', count: stats.totalMatches, color: 'bg-purple-500' },
        { stage: 'High Matches (90%+)', count: stats.highMatches, color: 'bg-orange-500' },
        { stage: 'Submissions', count: stats.totalSubmissions, color: 'bg-green-500' },
      ]
    : [];

  const maxCount = Math.max(...pipeline.map((p) => p.count), 1);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Overview of your recruiting pipeline</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => window.location.assign('/dashboard/candidates')}>
              <Upload className="w-4 h-4 mr-1" />
              Add Candidate
            </Button>
            <Button size="sm" onClick={() => window.location.assign('/dashboard/job-descriptions')}>
              <Target className="w-4 h-4 mr-1" />
              New AI Match
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.location.assign('/dashboard/talent-pools')}>
              <Plus className="w-4 h-4 mr-1" />
              Talent Pools
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.location.assign('/dashboard/ai-matching')}>
              <Filter className="w-4 h-4 mr-1" />
              AI Matching
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <StatsGrid />

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Activity - Full width on mobile, 2/3 on desktop */}
          <div className="lg:col-span-2">
            <RecentActivity />
          </div>

          {/* Pipeline Summary */}
          <div>
            <Card variant="default" padding="md">
              <CardHeader>
                <CardTitle>Pipeline Summary</CardTitle>
              </CardHeader>
              <CardContent>
                {!stats && (
                  <div className="flex items-center justify-center py-8 text-gray-500 dark:text-gray-400">
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    Loading...
                  </div>
                )}
                {stats && (
                  <div className="space-y-4">
                    {pipeline.map((stage) => (
                      <div key={stage.stage} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-3 h-3 rounded-full ${stage.color}`} />
                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{stage.stage}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-32 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${stage.color} rounded-full transition-all duration-500`}
                              style={{ width: `${Math.min(100, (stage.count / maxCount) * 100)}%` }}
                            />
                          </div>
                          <span className="text-sm font-semibold text-gray-900 dark:text-white w-10 text-right">{stage.count}</span>
                        </div>
      </div>
                    ))}
                    {pipeline.every((p) => p.count === 0) && (
                      <p className="text-sm text-gray-500 dark:text-gray-400 py-4">
                        No data yet. Add candidates and job descriptions to build your pipeline.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
