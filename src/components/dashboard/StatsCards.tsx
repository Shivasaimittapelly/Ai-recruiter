'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/Card';
import { Users, Briefcase, Target, Building2, Loader2, AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';

interface StatCardProps {
  title: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  iconBg: string;
  href?: string;
}

export function StatCard({ title, value, sub, icon, iconBg, href }: StatCardProps) {
  return (
    <Card variant="default" padding="md" className={clsx(href && 'cursor-pointer hover:shadow-md transition-shadow')}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-white mt-1">{value}</p>
          {sub && (
            <p className="text-sm mt-2 text-gray-500 dark:text-gray-400">{sub}</p>
          )}
        </div>
        <div className={clsx('p-3 rounded-xl', iconBg)}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

interface DashboardStats {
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

export function StatsGrid() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState(false);

  const fetchStats = async () => {
    setError(false);
    try {
      const res = await fetch('/api/dashboard', { credentials: 'include' });
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      setStats(data.stats || null);
    } catch {
      setError(true);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (error) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card variant="default" padding="md" className="sm:col-span-2 lg:col-span-4">
          <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
            <AlertCircle className="w-5 h-5" />
            <span>Could not load dashboard stats.</span>
            <button
              onClick={fetchStats}
              className="ml-auto text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Try again
            </button>
          </div>
        </Card>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} variant="default" padding="md">
            <div className="flex items-start justify-between">
              <div>
                <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                <div className="h-8 w-16 bg-gray-100 dark:bg-gray-800 rounded animate-pulse mt-2" />
              </div>
              <Loader2 className="w-5 h-5 text-gray-300 dark:text-gray-600 animate-spin" />
            </div>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <StatCard
        title="Total Candidates"
        value={stats.totalCandidates}
        sub={`${stats.activeCandidates} active · ${stats.placedCandidates} placed`}
        icon={<Users className="w-6 h-6 text-white" />}
        iconBg="bg-blue-600"
        href="/dashboard/candidates"
      />
      <StatCard
        title="Open Positions"
        value={stats.openJobDescriptions}
        sub={`${stats.totalJobDescriptions} total job descriptions`}
        icon={<Briefcase className="w-6 h-6 text-white" />}
        iconBg="bg-green-600"
        href="/dashboard/job-descriptions"
      />
      <StatCard
        title="AI Matches"
        value={stats.totalMatches}
        sub={`${stats.highMatches} scoring 90%+`}
        icon={<Target className="w-6 h-6 text-white" />}
        iconBg="bg-purple-600"
        href="/dashboard/ai-matching"
      />
      <StatCard
        title="Clients"
        value={stats.totalClients}
        sub={`${stats.totalSubmissions} submissions · ${stats.totalTalentPools} talent pools`}
        icon={<Building2 className="w-6 h-6 text-white" />}
        iconBg="bg-orange-600"
        href="/dashboard/clients"
      />
    </div>
  );
}
