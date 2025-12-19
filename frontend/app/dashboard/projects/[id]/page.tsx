'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Play, Upload, FileText, AlertCircle, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { apiRequest, uploadFiles } from '@/lib/api';
import { motion } from 'framer-motion';
import { FailureScoreGauge } from '@/components/FailureScoreGauge';
import { TimelineChart } from '@/components/TimelineChart';
import { CategoryChart } from '@/components/CategoryChart';
import ReactMarkdown from 'react-markdown';

interface Project {
  id: string;
  name: string;
  description: string | null;
  techStack: string | null;
  timeline: string | null;
  status: string;
  files: Array<{
    id: string;
    filename: string;
    fileType: string;
    createdAt: string;
  }>;
  analyses: Array<{
    id: string;
    status: string;
    failureScore: number | null;
    warningSignals: any;
    categorizedIssues: any;
    timeline: any;
    rootCauses: any;
    aiReport: string | null;
    createdAt: string;
    error?: string | null;
  }>;
}

export default function ProjectDetailPage() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useParams();
  const projectId = params.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [rerunLoading, setRerunLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    fetchProject();
  }, [user, projectId, router]);

  const fetchProject = async () => {
    try {
      const data = await apiRequest(`/projects/${projectId}`);
      setProject(data.project);
      // If analysis is queued/processing, poll for updates
      const latestAnalysis = data.project.analyses[0];
      if (latestAnalysis?.status === 'processing' || latestAnalysis?.status === 'queued') {
        setTimeout(fetchProject, 3000);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load project');
    } finally {
      setLoading(false);
    }
  };

  const handleStartAnalysis = async () => {
    setAnalyzing(true);
    setRerunLoading(true);
    setError('');

    try {
      await apiRequest(`/analysis/${projectId}/start`, { method: 'POST' });
      setTimeout(fetchProject, 2000);
    } catch (err: any) {
      setError(err.message || 'Failed to start analysis');
    } finally {
      setAnalyzing(false);
      setRerunLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    setError('');

    try {
      await uploadFiles(projectId, files, 'error_log');
      fetchProject();
    } catch (err: any) {
      setError(err.message || 'Failed to upload files');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    const confirmDelete = window.confirm('Delete this file? This action cannot be undone.');
    if (!confirmDelete) return;
    setDeletingFileId(fileId);
    setError('');
    try {
      await apiRequest(`/projects/files/${fileId}`, { method: 'DELETE' });
      setProject((prev) => {
        if (!prev) return prev;
        const updatedFiles = prev.files.filter((f) => f.id !== fileId);
        return { ...prev, files: updatedFiles };
      });
    } catch (err: any) {
      setError(err.message || 'Failed to delete file');
    } finally {
      setDeletingFileId(null);
    }
  };

  const exportMarkdown = (report?: string | null) => {
    if (!report) return;
    const blob = new Blob([report], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${project?.name || 'analysis'}-report.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    // Simple print-to-PDF leveraging browser print
    window.print();
  };

  const latestAnalysis = project?.analyses?.[0];

  const statusPill = (status: string) => {
    const styles: Record<string, string> = {
      queued: 'bg-primary/10 text-primary border border-primary/30',
      processing: 'bg-yellow-500/10 text-yellow-300 border border-yellow-500/40',
      completed: 'bg-green-500/10 text-green-300 border border-green-500/40',
      failed: 'bg-destructive/10 text-destructive border border-destructive/40',
    };
    const label = status === 'processing' ? 'Processing' : status.charAt(0).toUpperCase() + status.slice(1);
    return (
      <span className={`px-3 py-1 text-xs rounded-full ${styles[status] || 'bg-muted'}`}>
        {label}
      </span>
    );
  };

  const executiveInsight = () => {
    if (!latestAnalysis) return '';
    const score = latestAnalysis.failureScore !== null ? `Failure Score: ${latestAnalysis.failureScore}/100.` : '';
    const topCauses =
      latestAnalysis.rootCauses && latestAnalysis.rootCauses.length
        ? `Top causes: ${latestAnalysis.rootCauses.slice(0, 2).map((c: any) => c.title).join(', ')}.`
        : '';
    const signals =
      latestAnalysis.warningSignals && latestAnalysis.warningSignals.length
        ? `Key signals: ${latestAnalysis.warningSignals.slice(0, 2).map((s: any) => s.signal || s).join('; ')}.`
        : '';
    return `${score} ${topCauses} ${signals}`.trim();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-pulse text-primary">Loading...</div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Card className="glass border-destructive/50">
          <CardContent className="p-8 text-center">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <p className="text-destructive">Project not found</p>
            <Link href="/dashboard">
              <Button className="mt-4">Back to Dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      <header className="border-b border-primary/20 glass">
        <div className="container mx-auto px-4 py-4">
          <Link href="/dashboard">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {error && (
          <div className="mb-6 p-4 rounded-md bg-destructive/20 border border-destructive/50 text-destructive">
            {error}
          </div>
        )}

        {/* Project Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <Card className="glass border-primary/20">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-3xl mb-2">{project.name}</CardTitle>
                  <CardDescription>{project.description || 'No description'}</CardDescription>
                </div>
                <div className="flex items-center gap-3">
                  {latestAnalysis && statusPill(latestAnalysis.status)}
                  {project.files.length > 0 && (!latestAnalysis || (latestAnalysis.status !== 'processing' && latestAnalysis.status !== 'queued')) && (
                    <Button onClick={handleStartAnalysis} disabled={analyzing || rerunLoading}>
                      <Play className="h-4 w-4 mr-2" />
                      {latestAnalysis ? (rerunLoading ? 'Re-running...' : 'Re-run Analysis') : analyzing ? 'Starting...' : 'Start Analysis'}
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Tech Stack:</span>
                  <p className="mt-1">{project.techStack || 'N/A'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Timeline:</span>
                  <p className="mt-1">{project.timeline || 'N/A'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Files:</span>
                  <p className="mt-1">{project.files.length} uploaded</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Upload Files */}
        {project.files.length === 0 && (
          <Card className="glass border-primary/20 mb-8">
            <CardContent className="p-8 text-center">
              <Upload className="h-12 w-12 text-primary mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">No files uploaded</h3>
              <p className="text-muted-foreground mb-6">
                Upload project files to begin analysis
              </p>
              <label>
                <input
                  type="file"
                  multiple
                  accept=".txt,.log,.md"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Button as="span" disabled={uploading}>
                  {uploading ? 'Uploading...' : 'Upload Files'}
                </Button>
              </label>
            </CardContent>
          </Card>
        )}

        {/* Analysis Results */}
        {latestAnalysis && (
          <div className="space-y-8">
            {latestAnalysis.status === 'processing' && (
              <Card className="glass border-primary/20">
                <CardContent className="p-8 text-center">
                  <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                  <p className="text-lg">Analysis in progress...</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    This may take a few minutes
                  </p>
                </CardContent>
              </Card>
            )}

            {latestAnalysis.status === 'queued' && (
              <Card className="glass border-primary/20">
                <CardContent className="p-8 text-center">
                  <div className="animate-pulse h-12 w-12 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                  <p className="text-lg">Analysis queued...</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    You can keep working while this runs.
                  </p>
                </CardContent>
              </Card>
            )}

            {latestAnalysis.status === 'completed' && (
              <>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card className="glass border-primary/20">
                    <CardHeader>
                      <CardTitle>Executive Insight</CardTitle>
                      <CardDescription>Quick snapshot of the latest analysis</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground">
                        {executiveInsight() || 'No summary available.'}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>

                {/* Failure Score */}
                {latestAnalysis.failureScore !== null && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    <Card className="glass border-primary/20">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <TrendingUp className="h-5 w-5 text-primary" />
                          Failure Score
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <FailureScoreGauge score={latestAnalysis.failureScore} />
                      </CardContent>
                    </Card>
                  </motion.div>
                )}

                {/* Category Breakdown */}
                {latestAnalysis.categorizedIssues && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                  >
                    <Card className="glass border-primary/20">
                      <CardHeader>
                        <CardTitle>Issue Categories</CardTitle>
                        <CardDescription>Breakdown by category</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <CategoryChart data={latestAnalysis.categorizedIssues} />
                      </CardContent>
                    </Card>
                  </motion.div>
                )}

                {/* Timeline */}
                {latestAnalysis.timeline && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                  >
                    <Card className="glass border-primary/20">
                      <CardHeader>
                        <CardTitle>Failure Timeline</CardTitle>
                        <CardDescription>Chronological events and warning signals</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <TimelineChart data={latestAnalysis.timeline} />
                      </CardContent>
                    </Card>
                  </motion.div>
                )}

                {/* Root Causes */}
                {latestAnalysis.rootCauses && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                  >
                    <Card className="glass border-primary/20">
                      <CardHeader>
                        <CardTitle>Root Causes</CardTitle>
                        <CardDescription>Top 3 root causes identified</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {latestAnalysis.rootCauses.map((cause: any, index: number) => (
                          <div
                            key={index}
                            className="p-4 rounded-lg border border-primary/20 bg-card/50"
                          >
                            <div className="flex items-start gap-3">
                              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
                                {index + 1}
                              </div>
                              <div className="flex-1">
                                <h4 className="font-semibold text-lg mb-2">{cause.title}</h4>
                                <p className="text-muted-foreground mb-3">{cause.description}</p>
                                {cause.evidence && cause.evidence.length > 0 && (
                                  <div className="mt-3">
                                    <p className="text-sm font-medium mb-2">Evidence:</p>
                                    <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                                      {cause.evidence.map((ev: string, i: number) => (
                                        <li key={i}>{ev}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </motion.div>
                )}

                {/* AI Report */}
                {latestAnalysis.aiReport && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                  >
                    <Card className="glass border-primary/20">
                      <CardHeader>
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <CardTitle>AI Post-Mortem Report</CardTitle>
                            <CardDescription>Comprehensive analysis report</CardDescription>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button variant="secondary" size="sm" onClick={() => exportMarkdown(latestAnalysis.aiReport)}>
                              Export Markdown
                            </Button>
                            <Button variant="outline" size="sm" onClick={exportPDF}>
                              Export PDF
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="prose prose-invert max-w-none">
                          <ReactMarkdown>{latestAnalysis.aiReport}</ReactMarkdown>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
              </>
            )}

            {latestAnalysis.status === 'failed' && (
              <Card className="glass border-destructive/50">
                <CardContent className="p-8 text-center">
                  <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
                  <p className="text-destructive">Analysis failed</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    {latestAnalysis.error || 'Unknown error occurred'}
                  </p>
                  <Button onClick={handleStartAnalysis} className="mt-4">
                    Try Again
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Files List */}
        {project.files.length > 0 ? (
          <Card className="glass border-primary/20 mt-8">
            <CardHeader>
              <CardTitle>Uploaded Files</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {project.files.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center gap-3 p-3 rounded-lg border border-primary/10"
                  >
                    <FileText className="h-5 w-5 text-primary" />
                    <div className="flex-1">
                      <p className="font-medium">{file.filename}</p>
                      <p className="text-sm text-muted-foreground">{file.fileType}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={deletingFileId === file.id}
                      onClick={() => handleDeleteFile(file.id)}
                    >
                      {deletingFileId === file.id ? 'Deleting...' : '🗑️'}
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="glass border-primary/20 mt-8">
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              No files available. Upload files to run analysis.
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

