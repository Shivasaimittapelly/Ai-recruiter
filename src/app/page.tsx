'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import {
  Sparkles,
  Upload,
  FileText,
  CheckCircle,
  ArrowRight,
  Users,
  ShieldCheck,
  Cpu,
  Building2,
  LogIn,
  UserPlus,
  Briefcase,
  Search,
  Star,
  ChevronRight,
  Zap,
  Award,
  BarChart3
} from 'lucide-react';

export default function LandingPage() {
  const router = useRouter();
  const [jdText, setJdText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState<any[] | null>(null);
  const [error, setError] = useState('');

  const handleMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jdText.trim()) {
      setError('Please enter or paste a job description.');
      return;
    }
    setError('');
    setIsAnalyzing(true);
    setResults(null);

    try {
      // Single synchronous API call — analyzes JD text and scores candidates
      const res = await fetch('/api/matching/instant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jdText }),
      });

      if (!res.ok) {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        const data = await res.json();
        throw new Error(data.error || 'Failed to analyze job description');
      }

      const data = await res.json();
      setResults(data.matches || []);
      if ((data.matches || []).length === 0) {
        setError('No candidates in your database yet. Sign in and upload candidates to see matches.');
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-white/80 dark:bg-gray-950/80 border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-white shadow-md shadow-primary-500/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-primary-600 to-primary-800 bg-clip-text text-transparent">
              AI Recruiter
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-600 dark:text-gray-300">
            <a href="#features" className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">Features</a>
            <a href="#matcher" className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">Instant Match</a>
            <a href="#dashboard-preview" className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">Admin Portal</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm" className="gap-2">
                <LogIn className="w-4 h-4" />
                Sign In
              </Button>
            </Link>
            <Link href="/auth/register">
              <Button size="sm" className="gap-2 bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 text-white shadow-md shadow-primary-500/20">
                <UserPlus className="w-4 h-4" />
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-20 lg:py-32 bg-gradient-to-b from-primary-50/50 via-white to-white dark:from-gray-900/50 dark:via-gray-950 dark:to-gray-950">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:24px_24px]" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 text-xs font-semibold uppercase tracking-wider mb-6 shadow-sm">
              <Zap className="w-3.5 h-3.5" />
              Next-Gen AI Recruiting Platform
            </div>
            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-gray-900 dark:text-white leading-tight mb-6">
              Match Job Descriptions with <span className="bg-gradient-to-r from-primary-600 to-secondary-600 bg-clip-text text-transparent">Top Candidates</span> Instantly
            </h1>
            <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-300 leading-relaxed mb-8">
              Paste your job description below to test AI candidate matching right now. Unified dashboard, role-based access control, and automated resume intelligence.
            </p>
          </div>

          {/* Interactive JD Matcher Tool on Homepage */}
          <div id="matcher" className="max-w-4xl mx-auto">
            <Card variant="elevated" className="glass shadow-2xl border border-primary-100 dark:border-primary-900/50 p-6 sm:p-8 rounded-2xl">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">Instant JD Matcher</h3>
                </div>
                <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2.5 py-1 rounded-md">
                  Live AI Engine
                </span>
              </div>

              <form onSubmit={handleMatch} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Paste Job Description Text
                  </label>
                  <textarea
                    rows={5}
                    value={jdText}
                    onChange={(e) => setJdText(e.target.value)}
                    placeholder="e.g. Senior Full Stack Engineer with 5+ years of experience in React, Node.js, TypeScript, and PostgreSQL..."
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500 shadow-sm transition-all"
                  />
                </div>

                {error && (
                  <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                )}

                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                  <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-emerald-500" /> Secure & Private
                    </span>
                    <span className="flex items-center gap-1">
                      <Cpu className="w-4 h-4 text-primary-500" /> Vector Embeddings
                    </span>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={isAnalyzing}
                    className="w-full sm:w-auto gap-2 bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 text-white font-semibold shadow-lg shadow-primary-500/25"
                  >
                    {isAnalyzing ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Analyzing Match...
                      </>
                    ) : (
                      <>
                        Check Match <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </Button>
                </div>
              </form>

              {/* Match Results Display */}
              {results && (
                <div className="mt-8 border-t border-gray-200 dark:border-gray-800 pt-6 animate-fadeIn">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-md font-bold text-gray-900 dark:text-white flex items-center gap-2">
                      <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                      Top Matching Candidates ({results.length})
                    </h4>
                    <Link href="/dashboard/candidates" className="text-xs text-primary-600 hover:underline font-medium">
                      View all candidates in dashboard →
                    </Link>
                  </div>

                  {results.length === 0 ? (
                    <div className="text-center py-8 bg-gray-50 dark:bg-gray-900/50 rounded-xl">
                      <p className="text-sm text-gray-600 dark:text-gray-400">No candidates found in database. Sign in to upload candidates.</p>
                      <Link href="/auth/register" className="mt-3 inline-block">
                        <Button size="sm">Create Account & Upload Candidates</Button>
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {results.map((cand, idx) => (
                        <div key={cand.id || idx} className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-3">
                              <span className="font-semibold text-gray-900 dark:text-white text-base">
                                {cand.firstName} {cand.lastName}
                              </span>
                              <span className="text-xs px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-full font-medium">
                                {cand.matchScore}% Match
                              </span>
                            </div>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                              {cand.jobTitle || 'Professional'} • {cand.currentCompany || 'Independent'} • {cand.totalExperience || 3} yrs exp
                            </p>
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {(cand.matchedSkills || []).slice(0, 5).map((s: string, i: number) => (
                                <span key={i} className="text-[10px] px-2 py-0.5 bg-primary-50 dark:bg-primary-950 text-primary-700 dark:text-primary-300 rounded">
                                  {s}
                                </span>
                              ))}
                            </div>
                          </div>
                          <Link href="/login">
                            <Button size="sm" variant="outline" className="text-xs gap-1">
                              View Profile <ChevronRight className="w-3.5 h-3.5" />
                            </Button>
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20 bg-gray-50 dark:bg-gray-900/50 border-t border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white mb-4">
              Everything you need for enterprise recruiting
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Powerful AI tools combined with rigorous access control and applicant tracking.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <Card variant="elevated" className="p-6 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800">
              <div className="w-12 h-12 rounded-xl bg-primary-100 dark:bg-primary-900/40 text-primary-600 dark:text-primary-400 flex items-center justify-center mb-4">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">AI-Powered Matching</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                Vector embeddings and LLM analysis score and rank candidates against job requirements with high precision.
              </p>
            </Card>

            <Card variant="elevated" className="p-6 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Role-Based Access Control</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                Super Admins, Admins, Managers, and Recruiters with granular permissions and complete audit logs.
              </p>
            </Card>

            <Card variant="elevated" className="p-6 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800">
              <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-4">
                <BarChart3 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Unified Dashboard & Portal</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                Manage clients, job descriptions, resume uploads, pipelines, and analytics in one seamless interface.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white dark:bg-gray-950 border-t border-gray-200 dark:border-gray-800 py-12 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary-600 text-white flex items-center justify-center font-bold">
              AI
            </div>
            <span className="text-sm font-semibold text-gray-900 dark:text-white">AI Recruiter Platform</span>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            © 2026 AI Recruiter Platform. All rights reserved.
          </p>
          <div className="flex items-center gap-6 text-sm text-gray-600 dark:text-gray-400">
            <Link href="/login" className="hover:text-primary-600">Sign In</Link>
            <Link href="/auth/register" className="hover:text-primary-600">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
