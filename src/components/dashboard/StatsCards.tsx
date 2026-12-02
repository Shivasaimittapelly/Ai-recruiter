'use client';

import { Card, CardContent } from '@/components/ui/Card';
import { Users, Briefcase, Calendar, Target, TrendingUp, Clock } from 'lucide-react';
import { clsx } from 'clsx';

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon: React.ReactNode;
  iconBg: string;
  href?: string;
}

export function StatCard({ title, value, change, changeType = 'neutral', icon, iconBg, href }: StatCardProps) {
  return (
    <Card variant="default" padding="md" className={clsx(href && 'cursor-pointer hover:shadow-md transition-shadow')}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-white mt-1">{value}</p>
          {change && (
            <p className={clsx(
              'text-sm mt-2 flex items-center gap-1',
              changeType === 'positive' && 'text-green-600 dark:text-green-400',
              changeType === 'negative' && 'text-red-600 dark:text-red-400',
              changeType === 'neutral' && 'text-gray-500 dark:text-gray-400'
            )}>
              <TrendingUp className={clsx('w-4 h-4', changeType === 'negative' && 'rotate-180')} />
              {change}
            </p>
          )}
        </div>
        <div className={clsx('p-3 rounded-xl', iconBg)}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

export function StatsGrid() {
  const stats = [
    {
      title: 'Total Candidates',
      value: '2,847',
      change: '+12% from last month',
      changeType: 'positive' as const,
      icon: <Users className="w-6 h-6 text-white" />,
      iconBg: 'bg-blue-600',
      href: '/dashboard/candidates',
    },
    {
      title: 'Open Positions',
      value: '42',
      change: '+3 this week',
      changeType: 'positive' as const,
      icon: <Briefcase className="w-6 h-6 text-white" />,
      iconBg: 'bg-green-600',
      href: '/dashboard/jobs',
    },
    {
      title: 'Interviews This Week',
      value: '18',
      change: '5 today',
      changeType: 'neutral' as const,
      icon: <Calendar className="w-6 h-6 text-white" />,
      iconBg: 'bg-purple-600',
      href: '/dashboard/interviews',
    },
    {
      title: 'Match Rate',
      value: '78%',
      change: '+5% vs last quarter',
      changeType: 'positive' as const,
      icon: <Target className="w-6 h-6 text-white" />,
      iconBg: 'bg-orange-600',
      href: '/dashboard/matching',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {stats.map((stat, index) => (
        <StatCard key={index} {...stat} />
      ))}
    </div>
  );
}