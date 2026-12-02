'use client';

import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatsGrid } from '@/components/dashboard/StatsCards';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Plus, Download, Upload, Filter } from 'lucide-react';

export default function DashboardPage() {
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
            <Button variant="outline" size="sm">
              <Filter className="w-4 h-4 mr-1" />
              Filters
            </Button>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4 mr-1" />
              Export
            </Button>
            <Button size="sm">
              <Plus className="w-4 h-4 mr-1" />
              New Job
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

          {/* Quick Actions & Pipeline Summary */}
          <div className="space-y-6">
            {/* Quick Actions */}
            <Card variant="default" padding="none" className="overflow-hidden">
              <CardHeader className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="grid grid-cols-2 gap-1 p-4">
                  <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
                    <Plus className="w-6 h-6" />
                    <span className="font-medium">Add Candidate</span>
                  </Button>
                  <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
                    <Plus className="w-6 h-6" />
                    <span className="font-medium">Create Job</span>
                  </Button>
                  <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
                    <Upload className="w-6 h-6" />
                    <span className="font-medium">Bulk Upload</span>
                  </Button>
                  <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
                    <Filter className="w-6 h-6" />
                    <span className="font-medium">AI Match</span>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Pipeline Summary */}
            <Card variant="default" padding="md">
              <CardHeader>
                <CardTitle>Pipeline Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[
                    { stage: 'Sourced', count: 156, color: 'bg-gray-500' },
                    { stage: 'Screening', count: 42, color: 'bg-blue-500' },
                    { stage: 'Technical', count: 18, color: 'bg-purple-500' },
                    { stage: 'Final', count: 8, color: 'bg-orange-500' },
                    { stage: 'Offer', count: 5, color: 'bg-green-500' },
                    { stage: 'Hired', count: 3, color: 'bg-emerald-500' },
                  ].map((stage) => (
                    <div key={stage.stage} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full ${stage.color}`} />
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{stage.stage}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-32 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${stage.color} rounded-full transition-all duration-500`}
                            style={{ width: `${(stage.count / 156) * 100}%` }}
                          />
                        </div>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white w-10 text-right">{stage.count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}