'use client';

import { useState, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Loader2, Download, ChevronDown, ChevronUp, X, CheckCircle, AlertCircle, MinusCircle, PlusCircle, FileText, Brain, Sparkles, Copy } from 'lucide-react';
import { clsx } from 'clsx';
import { format } from 'date-fns';

// Score color helper - must be at module level before components
const getScoreColor = (score: number) => {
  if (score >= 85) return 'text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30';
  if (score >= 70) return 'text-yellow-600 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-900/30';
  return 'text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900/30';
};

interface CandidateMatch {
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    jobTitle: string;
    currentCompany: string;
    totalExperience: number | null;
    currentLocation: string;
  };
  matchScore: number;
  breakdown: {
    skills: number;
    experience: number;
    roleRelevance: number;
  };
  matchedSkills: string[];
  partialMatches: string[];
  missingSkills: string[];
}

interface MatchResponse {
  success: boolean;
  engine: string;
  jdSkillsDetected: string[];
  jdYearsRequired: number | null;
  candidatesEvaluated: number;
  matches: CandidateMatch[];
}

interface TailorRequest {
  resumeId: string;
  jobDescriptionId: string;
  options: {
    length: '1 Page' | '2 Pages' | '3 Pages';
    style: 'ATS Optimized' | 'Professional' | 'Technical Executive';
    emphasis: 'Technical Skills' | 'Leadership' | 'Achievements' | 'Balanced';
    format: 'PDF' | 'DOCX' | 'Both';
  };
}

interface TailoredResume {
  id: string;
  candidateId: string;
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    jobTitle: string;
  };
  versionLabel: string;
  filePath: string;
  fileName: string;
  createdAt: string;
  updatedAt: string;
}

export default function JobDescriptionsPage() {
  const [jdText, setJdText] = useState('');
  const [matching, setMatching] = useState(false);
  const [matchResult, setMatchResult] = useState<MatchResponse | null>(null);
  const [expandedCandidate, setExpandedCandidate] = useState<string | null>(null);
  const [tailoring, setTailoring] = useState<Record<string, boolean>>({});
  const [tailoredResumes, setTailoredResumes] = useState<Record<string, TailoredResume>>({});
  const [showTailorModal, setShowTailorModal] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateMatch | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const showToast = (type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  };

  const handleMatch = async () => {
    if (!jdText.trim() || jdText.trim().length < 10) {
      showToast('error', 'Please enter a job description (minimum 10 characters)');
      return;
    }

    setMatching(true);
    setMatchResult(null);
    setExpandedCandidate(null);

    try {
      const res = await fetch('/api/matching/instant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jdText }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Matching failed');
      }

      setMatchResult(data);
      showToast('success', `Found ${data.matches.length} matching candidates`);
    } catch (error) {
      console.error('Matching error:', error);
      showToast('error', error instanceof Error ? error.message : 'Matching failed');
    } finally {
      setMatching(false);
    }
  };

  const handleTailorResume = async (candidate: CandidateMatch) => {
    setSelectedCandidate(candidate);
    setShowTailorModal(true);
  };

  const handleTailorSubmit = async (options: TailorRequest['options']) => {
    if (!selectedCandidate || !matchResult) return;

    const candidateId = selectedCandidate.candidate.id;
    setTailoring(prev => ({ ...prev, [candidateId]: true }));

    try {
      // For demo: we create a mock JD from the text to get a JD ID
      // In production, you'd save the JD first or use an existing one
      const jdTitle = extractJDTitle(jdText) || 'Pasted Job Description';

      // First, create a temporary JD or use the matching results
      // We'll simulate the tailoring by calling the API
      // Note: The API expects a resumeId and jobDescriptionId
      // For now, we'll use the candidate's primary resume

      // Get candidate's primary resume
      const resumeRes = await fetch(`/api/candidates/${candidateId}/resumes?primary=true`);
      const resumeData = await resumeRes.json();

      if (!resumeData.resumes || resumeData.resumes.length === 0) {
        throw new Error('No primary resume found for this candidate');
      }

      const resumeId = resumeData.resumes[0].id;

      // Create a temporary JD from the pasted text
      const jdRes = await fetch('/api/job-descriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: jdTitle,
          rawText: jdText,
          status: 'DRAFT',
        }),
      });

      const jdData = await jdRes.json();

      if (!jdRes.ok) {
        throw new Error(jdData.error || 'Failed to create job description');
      }

      const jobDescriptionId = jdData.jobDescription.id;

      // Trigger tailoring
      const tailorRes = await fetch('/api/resume-tailoring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeId,
          jobDescriptionId,
          options,
        }),
      });

      const tailorData = await tailorRes.json();

      if (!tailorRes.ok) {
        throw new Error(tailorData.error || 'Tailoring failed');
      }

      // Poll for completion (simplified - in production use WebSocket or polling)
      const jobId = tailorData.jobId;
      const tailoredResume = await pollTailoringCompletion(jobId, candidateId);

      if (tailoredResume) {
        setTailoredResumes(prev => ({ ...prev, [candidateId]: tailoredResume }));
        showToast('success', `Resume tailored for ${selectedCandidate.candidate.firstName} ${selectedCandidate.candidate.lastName}!`);

        // Auto-download if single format
        if (options.format !== 'Both') {
          downloadTailoredResume(tailoredResume);
        }
      }
    } catch (error) {
      console.error('Tailoring error:', error);
      showToast('error', error instanceof Error ? error.message : 'Tailoring failed');
    } finally {
      setTailoring(prev => ({ ...prev, [candidateId]: false }));
      setShowTailorModal(false);
      setSelectedCandidate(null);
    }
  };

  const pollTailoringCompletion = async (jobId: string, candidateId: string): Promise<TailoredResume | null> => {
    // Poll the tailoring jobs endpoint
    for (let i = 0; i < 30; i++) { // Max 60 seconds
      await new Promise(r => setTimeout(r, 2000));

      try {
        const res = await fetch(`/api/resume-tailoring?resumeId=${candidateId}&status=COMPLETED`);
        const data = await res.json();

        if (data.tailoringJobs && data.tailoringJobs.length > 0) {
          const job = data.tailoringJobs[0];
          if (job.tailoredSubmissions && job.tailoredSubmissions.length > 0) {
            const submission = job.tailoredSubmissions[0];
            return {
              id: job.id,
              candidateId,
              candidate: { id: candidateId, firstName: '', lastName: '', email: '', jobTitle: '' },
              versionLabel: job.versionLabel || `Tailored ${format(new Date(), 'MMM d, yyyy')}`,
              filePath: job.filePath || '',
              fileName: job.fileName || `tailored-resume-${candidateId}.pdf`,
              createdAt: job.createdAt,
              updatedAt: job.updatedAt,
            };
          }
        }
      } catch (e) {
        console.error('Polling error:', e);
      }
    }
    return null;
  };

  const downloadTailoredResume = async (resume: TailoredResume) => {
    try {
      // In production, this would download from the file path
      // For now, we'll trigger a download of a generated file
      const res = await fetch(`/api/resumes/${resume.id}/download`);
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = resume.fileName;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        showToast('success', 'Download started');
      } else {
        showToast('error', 'Download failed');
      }
    } catch (error) {
      console.error('Download error:', error);
      showToast('error', 'Download failed');
    }
  };

  const extractJDTitle = (text: string): string => {
    const lines = text.split('\n').filter(l => l.trim());
    // Try to find a title-like line
    for (const line of lines.slice(0, 5)) {
      const trimmed = line.trim();
      if (trimmed.length > 5 && trimmed.length < 100 &&
          !trimmed.toLowerCase().includes('experience') &&
          !trimmed.toLowerCase().includes('year') &&
          !trimmed.toLowerCase().includes('skill')) {
        return trimmed;
      }
    }
    return '';
  };

  const toggleExpand = (candidateId: string) => {
    setExpandedCandidate(prev => prev === candidateId ? null : candidateId);
  };

  const copyJDText = () => {
    navigator.clipboard.writeText(jdText);
    showToast('success', 'Job description copied to clipboard');
  };

  const clearJDText = () => {
    setJdText('');
    setMatchResult(null);
    setExpandedCandidate(null);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Job Descriptions</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Paste a job description to instantly match candidates and tailor resumes</p>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className={clsx(
            'fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg animate-slide-in',
            toast.type === 'success' ? 'bg-green-600 text-white' :
            toast.type === 'error' ? 'bg-red-600 text-white' :
            'bg-blue-600 text-white'
          )}>
            <div className="flex items-center gap-2">
              {toast.type === 'success' && <CheckCircle className="w-5 h-5" />}
              {toast.type === 'error' && <AlertCircle className="w-5 h-5" />}
              {toast.type === 'info' && <Sparkles className="w-5 h-5" />}
              <span>{toast.message}</span>
              <button onClick={() => setToast(null)} className="ml-2 text-white/80 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* JD Input Section */}
        <Card variant="default" padding="lg">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                Paste Job Description
              </CardTitle>
              {jdText && (
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={copyJDText}>
                    <Copy className="w-4 h-4 mr-1" />
                    Copy
                  </Button>
                  <Button variant="ghost" size="sm" onClick={clearJDText}>
                    <X className="w-4 h-4 mr-1" />
                    Clear
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste the full job description here... (requirements, responsibilities, skills, experience, etc.)"
              rows={8}
              className="font-mono text-sm"
            />
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {jdText.trim().length} characters • {jdText.trim().split(/\s+/).filter(Boolean).length} words
              </p>
              <Button
                onClick={handleMatch}
                disabled={matching || jdText.trim().length < 10}
                size="lg"
                className="gap-2"
              >
                {matching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Matching...
                  </>
                ) : (
                  <>
                    <Brain className="w-4 h-4" />
                    Match Candidates
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Match Results */}
        {matchResult && (
          <Card variant="default" padding="lg">
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-purple-600" />
                    Top Matches ({matchResult.matches.length})
                  </CardTitle>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Engine: {matchResult.engine} • {matchResult.candidatesEvaluated} candidates evaluated •
                    {matchResult.jdSkillsDetected.length} skills detected • {matchResult.jdYearsRequired ? `${matchResult.jdYearsRequired}+ years` : 'No experience specified'}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {matchResult.matches.length === 0 ? (
                <div className="text-center py-12">
                  <AlertCircle className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-1">No matches found</h3>
                  <p className="text-gray-500 dark:text-gray-400">Try adjusting the job description or check if candidates exist in your database</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {matchResult.matches.map((match, index) => (
                    <CandidateMatchCard
                      key={match.candidate.id}
                      match={match}
                      index={index + 1}
                      isExpanded={expandedCandidate === match.candidate.id}
                      onToggleExpand={() => toggleExpand(match.candidate.id)}
                      onTailor={handleTailorResume}
                      tailoring={tailoring[match.candidate.id]}
                      tailoredResume={tailoredResumes[match.candidate.id]}
                      onDownload={() => tailoredResumes[match.candidate.id] && downloadTailoredResume(tailoredResumes[match.candidate.id])}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tailor Resume Modal */}
        {showTailorModal && selectedCandidate && (
          <TailorResumeModal
            candidate={selectedCandidate}
            onClose={() => { setShowTailorModal(false); setSelectedCandidate(null); }}
            onSubmit={handleTailorSubmit}
          />
        )}
      </div>
    </DashboardLayout>
  );
}

// ============================================
// Candidate Match Card Component
// ============================================

interface CandidateMatchCardProps {
  match: CandidateMatch;
  index: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onTailor: (candidate: CandidateMatch) => void;
  tailoring: boolean;
  tailoredResume: TailoredResume | undefined;
  onDownload: () => void;
}

function CandidateMatchCard({ match, index, isExpanded, onToggleExpand, onTailor, tailoring, tailoredResume, onDownload }: CandidateMatchCardProps) {
  const { candidate, matchScore, breakdown, matchedSkills, partialMatches, missingSkills } = match;
  const fullName = `${candidate.firstName} ${candidate.lastName}`.trim();

  return (
    <Card variant="outlined" padding="none" className="overflow-hidden">
      {/* Main Card */}
      <div className="p-4">
        <div className="flex items-start gap-4">
          {/* Rank Badge */}
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
            <span className="font-bold text-blue-600 dark:text-blue-400 text-lg">{index}</span>
          </div>

          {/* Candidate Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white truncate max-w-xs">{fullName}</h4>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{candidate.jobTitle || 'No title'}</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1">
                    {candidate.currentCompany && (
                      <>
                        <span>@</span>
                        <span>{candidate.currentCompany}</span>
                      </>
                    )}
                    {candidate.currentLocation && (
                      <>
                        <span>•</span>
                        <span>{candidate.currentLocation}</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Match Score */}
              <div className="flex flex-col items-end gap-2 flex-shrink-0">
                <div className={clsx(
                  'px-3 py-1.5 rounded-lg font-bold text-lg',
                  getScoreColor(matchScore)
                )}>
                  {matchScore}%
                </div>
                <button
                  onClick={onToggleExpand}
                  className="text-sm text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1"
                >
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  {isExpanded ? 'Hide Details' : 'Show Breakdown'}
                </button>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="flex flex-wrap gap-4 mt-3 pt-3 border-t border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                <span className="font-medium">{candidate.totalExperience ?? 0} yrs</span> exp
              </div>
              <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                <span className="font-medium">{breakdown.skills}%</span> skills
              </div>
              <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                <span className="font-medium">{breakdown.experience}%</span> experience
              </div>
              <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                <span className="font-medium">{breakdown.roleRelevance}%</span> role fit
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2 flex-shrink-0">
            <Button
              onClick={() => onTailor(match)}
              disabled={tailoring}
              className="w-full"
              size="sm"
            >
              {tailoring ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                  Tailoring...
                </>
              ) : tailoredResume ? (
                <>
                  <CheckCircle className="w-4 h-4 mr-1" />
                  Tailored
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-1" />
                  Tailor Resume
                </>
              )}
            </Button>
            {tailoredResume && (
              <Button
                variant="outline"
                onClick={onDownload}
                className="w-full"
                size="sm"
              >
                <Download className="w-4 h-4 mr-1" />
                Download
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Expanded Breakdown */}
      {isExpanded && (
        <div className="bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-700 p-4 animate-slide-down">
          <div className="grid gap-4 md:grid-cols-3">
            {/* Matching Skills */}
            <SkillSection
              title="Matching Skills"
              icon={<CheckCircle className="w-4 h-4" />}
              skills={matchedSkills}
              color="green"
              emptyMessage="No exact skill matches"
            />

            {/* Partial / Likely Matches */}
            <SkillSection
              title="Partial / Likely Matches"
              icon={<PlusCircle className="w-4 h-4" />}
              skills={partialMatches}
              color="yellow"
              emptyMessage="No related skills found"
            />

            {/* Missing Skills / Gaps */}
            <SkillSection
              title="Missing Skills / Gaps"
              icon={<MinusCircle className="w-4 h-4" />}
              skills={missingSkills}
              color="red"
              emptyMessage="No critical gaps"
            />
          </div>
        </div>
      )}
    </Card>
  );
}

// ============================================
// Skill Section Component
// ============================================

interface SkillSectionProps {
  title: string;
  icon: React.ReactNode;
  skills: string[];
  color: 'green' | 'yellow' | 'red';
  emptyMessage: string;
}

function SkillSection({ title, icon, skills, color, emptyMessage }: SkillSectionProps) {
  const colorClasses = {
    green: 'text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800',
    yellow: 'text-yellow-700 dark:text-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800',
    red: 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800',
  };

  const iconColors = {
    green: 'text-green-600 dark:text-green-400',
    yellow: 'text-yellow-600 dark:text-yellow-400',
    red: 'text-red-600 dark:text-red-400',
  };

  return (
    <div className={clsx('rounded-lg p-4 border', colorClasses[color])}>
      <div className="flex items-center gap-2 mb-3">
        <span className={iconColors[color]}>{icon}</span>
        <h5 className="font-medium text-gray-900 dark:text-white">{title}</h5>
        <span className="ml-auto px-2 py-0.5 text-xs font-medium rounded-full bg-white dark:bg-gray-700">
          {skills.length}
        </span>
      </div>
      {skills.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {skills.map((skill, i) => (
            <Badge key={i} variant="outline" className={clsx('text-xs', colorClasses[color].replace('bg-', '').replace('border-', 'border-'))}>
              {skill}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-sm text-gray-500 dark:text-gray-400 italic">{emptyMessage}</p>
      )}
    </div>
  );
}

// ============================================
// Tailor Resume Modal
// ============================================

interface TailorResumeModalProps {
  candidate: CandidateMatch;
  onClose: () => void;
  onSubmit: (options: TailorRequest['options']) => void;
}

function TailorResumeModal({ candidate, onClose, onSubmit }: TailorResumeModalProps) {
  const [options, setOptions] = useState<TailorRequest['options']>({
    length: '2 Pages',
    style: 'ATS Optimized',
    emphasis: 'Balanced',
    format: 'PDF',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    await onSubmit(options);
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Tailor Resume</CardTitle>
            <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded">
              <X className="w-5 h-5" />
            </button>
          </div>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                Tailoring for <strong className="text-gray-900 dark:text-white">
                  {candidate.candidate.firstName} {candidate.candidate.lastName}
                </strong> — {candidate.matchScore}% match
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Length</label>
              <select
                value={options.length}
                onChange={(e) => setOptions(prev => ({ ...prev, length: e.target.value as any }))}
                className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="1 Page">1 Page</option>
                <option value="2 Pages">2 Pages</option>
                <option value="3 Pages">3 Pages</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Style</label>
              <select
                value={options.style}
                onChange={(e) => setOptions(prev => ({ ...prev, style: e.target.value as any }))}
                className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ATS Optimized">ATS Optimized</option>
                <option value="Professional">Professional</option>
                <option value="Technical Executive">Technical Executive</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Emphasis</label>
              <select
                value={options.emphasis}
                onChange={(e) => setOptions(prev => ({ ...prev, emphasis: e.target.value as any }))}
                className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Technical Skills">Technical Skills</option>
                <option value="Leadership">Leadership</option>
                <option value="Achievements">Achievements</option>
                <option value="Balanced">Balanced</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Format</label>
              <select
                value={options.format}
                onChange={(e) => setOptions(prev => ({ ...prev, format: e.target.value as any }))}
                className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="PDF">PDF</option>
                <option value="DOCX">DOCX</option>
                <option value="Both">Both</option>
              </select>
            </div>
          </CardContent>
          <CardFooter className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                  Tailoring...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-1" />
                  Generate & Download
                </>
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}