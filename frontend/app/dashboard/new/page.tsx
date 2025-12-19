'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Upload, FileText } from 'lucide-react';
import Link from 'next/link';
import { apiRequest, uploadFiles } from '@/lib/api';
import { motion } from 'framer-motion';

export default function NewProjectPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Form data
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [techStack, setTechStack] = useState('');
  const [timeline, setTimeline] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [fileType, setFileType] = useState('error_log');
  const [projectId, setProjectId] = useState<string | null>(null);

  const handleCreateProject = async () => {
    if (!name.trim()) {
      setError('Project name is required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await apiRequest('/projects', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description: description || undefined,
          techStack: techStack || undefined,
          timeline: timeline || undefined,
        }),
      });

      setProjectId(data.project.id);
      setStep(2);
    } catch (err: any) {
      setError(err.message || 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async () => {
    if (!projectId || files.length === 0) {
      setError('Please select files to upload');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await uploadFiles(projectId, files, fileType);
      router.push(`/dashboard/projects/${projectId}`);
    } catch (err: any) {
      setError(err.message || 'Failed to upload files');
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return null;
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

      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card className="glass-strong border-primary/20">
            <CardHeader>
              <CardTitle className="text-2xl">Create New Project</CardTitle>
              <CardDescription>
                {step === 1 ? 'Enter project details' : 'Upload project files for analysis'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {error && (
                <div className="mb-4 p-3 rounded-md bg-destructive/20 border border-destructive/50 text-destructive text-sm">
                  {error}
                </div>
              )}

              {step === 1 ? (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="name">Project Name *</Label>
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., E-commerce Platform Failure"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Brief description of the project..."
                      rows={4}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="techStack">Tech Stack</Label>
                    <Input
                      id="techStack"
                      value={techStack}
                      onChange={(e) => setTechStack(e.target.value)}
                      placeholder="e.g., React, Node.js, PostgreSQL"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="timeline">Timeline</Label>
                    <Input
                      id="timeline"
                      value={timeline}
                      onChange={(e) => setTimeline(e.target.value)}
                      placeholder="e.g., 6 months, Q1 2024"
                    />
                  </div>

                  <Button onClick={handleCreateProject} disabled={loading} className="w-full">
                    {loading ? 'Creating...' : 'Continue to File Upload'}
                  </Button>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="fileType">File Type</Label>
                    <select
                      id="fileType"
                      value={fileType}
                      onChange={(e) => setFileType(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="error_log">Error Logs</option>
                      <option value="git_commits">Git Commits</option>
                      <option value="meeting_notes">Meeting Notes</option>
                      <option value="retrospective">Retrospective Notes</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="files">Upload Files (Text files only)</Label>
                    <div className="border-2 border-dashed border-primary/30 rounded-lg p-8 text-center">
                      <input
                        type="file"
                        id="files"
                        multiple
                        accept=".txt,.log,.md"
                        onChange={(e) => {
                          const selectedFiles = Array.from(e.target.files || []);
                          setFiles(selectedFiles);
                        }}
                        className="hidden"
                      />
                      <label htmlFor="files" className="cursor-pointer">
                        <Upload className="h-12 w-12 text-primary mx-auto mb-4" />
                        <p className="text-sm text-muted-foreground">
                          Click to upload or drag and drop
                        </p>
                        <p className="text-xs text-muted-foreground mt-2">
                          Multiple files supported
                        </p>
                      </label>
                    </div>
                    {files.length > 0 && (
                      <div className="mt-4 space-y-2">
                        {files.map((file, index) => (
                          <div key={index} className="flex items-center gap-2 text-sm">
                            <FileText className="h-4 w-4 text-primary" />
                            <span>{file.name}</span>
                            <span className="text-muted-foreground">
                              ({(file.size / 1024).toFixed(2)} KB)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex gap-4">
                    <Button
                      variant="outline"
                      onClick={() => setStep(1)}
                      className="flex-1"
                    >
                      Back
                    </Button>
                    <Button
                      onClick={handleFileUpload}
                      disabled={loading || files.length === 0}
                      className="flex-1"
                    >
                      {loading ? 'Uploading...' : 'Upload & Continue'}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </main>
    </div>
  );
}

