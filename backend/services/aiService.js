import OpenAI from 'openai';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Detect recoverable AI failures that should trigger demo fallback
function isDemoFallbackError(error) {
  const status = error?.status || error?.response?.status;
  if ([401, 404, 429].includes(status)) return true;
  const message = String(error?.message || '').toLowerCase();
  if (message.includes('fetch failed') || message.includes('network') || message.includes('timed out')) {
    return true;
  }
  return false;
}

// Produce a realistic mocked analysis when OpenAI is unavailable (DEMO_AI_MODE)
function generateDemoAnalysis(project) {
  const signals = [
    { signal: 'Repeated deployment failures on main branch', severity: 'high', source: 'error_log', timestamp: 'T-14d' },
    { signal: 'Unresolved API timeouts reported in standups', severity: 'medium', source: 'meeting_notes', timestamp: 'T-10d' },
    { signal: 'Scope creep noted without resource increase', severity: 'medium', source: 'retrospective', timestamp: 'T-21d' },
  ];

  const categorizedIssues = {
    TECHNICAL: [signals[0]],
    PROCESS: [signals[2]],
    COMMUNICATION: [],
    MANAGEMENT: [],
    RESOURCE: [signals[1]],
  };

  const timeline = [
    { date: 'T-21d', event: 'Scope expanded without additional capacity', signals: [signals[2].signal], severity: 'medium', ignored: true },
    { date: 'T-14d', event: 'Frequent deployment rollbacks due to API errors', signals: [signals[0].signal], severity: 'high', ignored: false },
    { date: 'T-10d', event: 'Standups flagged unresolved timeouts', signals: [signals[1].signal], severity: 'high', ignored: true },
    { date: 'T-3d', event: 'Release candidate missed due to blocker backlog', signals: [signals[0].signal, signals[1].signal], severity: 'critical', ignored: true },
  ];

  const rootCauses = [
    {
      title: 'Unaddressed API stability issues',
      description: 'Persistent timeouts and rollbacks were not resolved before release freeze.',
      evidence: ['Repeated deployment failures', 'Standup notes mentioning timeouts'],
      impact: 'high',
      preventable: true,
    },
    {
      title: 'Scope increase without capacity planning',
      description: 'Additional features added mid-cycle without adjusting resources.',
      evidence: ['Retrospective notes on scope creep', 'Missed release candidate'],
      impact: 'medium',
      preventable: true,
    },
    {
      title: 'Insufficient incident response loop',
      description: 'Signals were captured but not actioned, allowing issues to compound.',
      evidence: ['Ignored standup warnings', 'Backlog growth'],
      impact: 'medium',
      preventable: true,
    },
  ];

  const failureScore = 72;

  const executiveInsight = `Failure Score ${failureScore}/100. Top causes: ${rootCauses
    .slice(0, 2)
    .map((c) => c.title)
    .join(', ')}. Signals flagged but unaddressed led to compounded outages.`;

  const aiReport = `# Executive Summary
Project "${project.name}" experienced a high-severity failure (score ${failureScore}/100) driven by unresolved API instability and unmanaged scope expansion.

# What Failed
The release candidate was missed and deployments repeatedly rolled back due to API timeouts and instability.

# Why It Failed
1. Unaddressed API stability issues (high impact)
2. Scope increase without capacity planning (medium impact)
3. Insufficient incident response loop (medium impact)

# Timeline of Failure
- T-21d: Scope expanded without added capacity (ignored)
- T-14d: Deployment rollbacks from API errors (acknowledged)
- T-10d: Standups flagged timeouts (ignored)
- T-3d: Release candidate missed; blockers unresolved

# Warning Signals Ignored
- Standup notes on API timeouts
- Scope creep without resourcing

# What Could Have Prevented This
- Stabilize API before feature expansion
- Capacity planning for scope changes
- Formal incident response with owners and SLAs

# Lessons Learned
- Protect stability gates before adding scope
- Act on early warning signals from ops and standups
- Maintain a rollback and observability playbook`;

  return {
    warningSignals: signals,
    categorizedIssues,
    timeline,
    rootCauses,
    failureScore,
    aiReport,
    executiveInsight,
  };
}

// Log AI call
async function logAICall(userId, projectId, step, prompt, response, tokens, error) {
  try {
    await prisma.aICallLog.create({
      data: {
        userId,
        projectId,
        step,
        prompt: prompt.substring(0, 10000), // Limit prompt size
        response: response ? response.substring(0, 10000) : null,
        tokens,
        error
      }
    });
  } catch (err) {
    console.error('Failed to log AI call:', err);
  }
}

// Step 1: Signal Extraction
export async function extractSignals(projectId, userId) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { files: true }
  });

  if (!project || project.files.length === 0) {
    throw new Error('No files found for analysis');
  }

  const allContent = project.files.map(f => `[${f.fileType}] ${f.filename}:\n${f.content}`).join('\n\n---\n\n');

  const prompt = `You are an expert project failure analyst. Analyze the following project data and extract WARNING SIGNALS that indicate problems.

Project: ${project.name}
Description: ${project.description || 'N/A'}
Tech Stack: ${project.techStack || 'N/A'}
Timeline: ${project.timeline || 'N/A'}

Project Data:
${allContent}

Extract warning signals such as:
- Repeated errors or failures
- Delays mentioned
- Unresolved blockers
- Communication breakdowns
- Resource constraints
- Technical debt indicators
- Timeline slippage
- Team conflicts

Return a JSON object with this structure:
{
  "signals": [
    {
      "signal": "Brief description of the warning",
      "severity": "low|medium|high",
      "source": "Which file/context this came from",
      "timestamp": "If available, when this occurred"
    }
  ]
}

Return ONLY valid JSON, no markdown, no explanations.`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      response_format: { type: 'json_object' }
    });

    const response = completion.choices[0].message.content;
    let parsed;
    try {
      parsed = typeof response === 'string' ? JSON.parse(response) : response;
    } catch (e) {
      // If response is not JSON, try to extract array
      parsed = { signals: [] };
    }
    const signals = parsed.signals || (Array.isArray(parsed) ? parsed : []);

    await logAICall(userId, projectId, 'signal_extraction', prompt, response, completion.usage?.total_tokens, null);

    return Array.isArray(signals) ? signals : [];
  } catch (error) {
    await logAICall(userId, projectId, 'signal_extraction', prompt, null, null, error.message);
    throw error;
  }
}

// Step 2: Categorization
export async function categorizeIssues(signals, projectId, userId) {
  const prompt = `Categorize the following warning signals into these categories:
- TECHNICAL: Code issues, bugs, infrastructure problems
- PROCESS: Workflow, methodology, deployment issues
- COMMUNICATION: Miscommunication, unclear requirements, lack of updates
- MANAGEMENT: Planning, prioritization, decision-making issues
- RESOURCE: Team size, time, budget, tooling constraints

Signals:
${JSON.stringify(signals, null, 2)}

Return a JSON object with this structure:
{
  "TECHNICAL": [array of signals],
  "PROCESS": [array of signals],
  "COMMUNICATION": [array of signals],
  "MANAGEMENT": [array of signals],
  "RESOURCE": [array of signals]
}

Return ONLY valid JSON, no markdown.`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      response_format: { type: 'json_object' }
    });

    const response = completion.choices[0].message.content;
    let categorized;
    try {
      categorized = typeof response === 'string' ? JSON.parse(response) : response;
    } catch (e) {
      categorized = {
        TECHNICAL: [],
        PROCESS: [],
        COMMUNICATION: [],
        MANAGEMENT: [],
        RESOURCE: []
      };
    }

    await logAICall(userId, projectId, 'categorization', prompt, response, completion.usage?.total_tokens, null);

    return categorized;
  } catch (error) {
    await logAICall(userId, projectId, 'categorization', prompt, null, null, error.message);
    throw error;
  }
}

// Step 3: Timeline Reconstruction
export async function reconstructTimeline(project, signals, categorizedIssues, projectId, userId) {
  const prompt = `Reconstruct a chronological timeline of failure events from this project.

Project: ${project.name}
Timeline Context: ${project.timeline || 'N/A'}

Warning Signals:
${JSON.stringify(signals, null, 2)}

Categorized Issues:
${JSON.stringify(categorizedIssues, null, 2)}

Create a timeline showing:
1. When warning signals first appeared
2. How issues escalated
3. Key decision points
4. When problems became critical

Return a JSON object with this structure:
{
  "timeline": [
    {
      "date": "Estimated or actual date",
      "event": "What happened",
      "signals": ["Which warning signals were present"],
      "severity": "low|medium|high|critical",
      "ignored": true
    }
  ]
}

Order chronologically. Return ONLY valid JSON, no markdown.`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      response_format: { type: 'json_object' }
    });

    const response = completion.choices[0].message.content;
    let parsed;
    try {
      parsed = typeof response === 'string' ? JSON.parse(response) : response;
    } catch (e) {
      parsed = { timeline: [] };
    }
    const timeline = parsed.timeline || parsed.events || [];

    await logAICall(userId, projectId, 'timeline', prompt, response, completion.usage?.total_tokens, null);

    return Array.isArray(timeline) ? timeline : [];
  } catch (error) {
    await logAICall(userId, projectId, 'timeline', prompt, null, null, error.message);
    throw error;
  }
}

// Step 4: Root Cause Analysis
export async function analyzeRootCauses(project, signals, categorizedIssues, timeline, projectId, userId) {
  const prompt = `Perform root cause analysis for this project failure.

Project: ${project.name}
Description: ${project.description || 'N/A'}

Warning Signals:
${JSON.stringify(signals.slice(0, 20), null, 2)}

Categorized Issues:
${JSON.stringify(categorizedIssues, null, 2)}

Timeline:
${JSON.stringify(timeline, null, 2)}

Identify the TOP 3 ROOT CAUSES. A root cause is the fundamental reason why the failure occurred, not just a symptom.

For each root cause, explain:
- What it is
- Why it caused the failure
- How it connects to the symptoms
- What evidence supports it

Return JSON:
{
  "rootCauses": [
    {
      "title": "Root cause title",
      "description": "Detailed explanation",
      "evidence": ["Supporting evidence points"],
      "impact": "high|medium|low",
      "preventable": true/false
    }
  ]
}

Return ONLY valid JSON, no markdown.`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      response_format: { type: 'json_object' }
    });

    const response = completion.choices[0].message.content;
    let parsed;
    try {
      parsed = typeof response === 'string' ? JSON.parse(response) : response;
    } catch (e) {
      parsed = { rootCauses: [] };
    }
    const rootCauses = parsed.rootCauses || [];

    await logAICall(userId, projectId, 'root_cause', prompt, response, completion.usage?.total_tokens, null);

    return Array.isArray(rootCauses) ? rootCauses : [];
  } catch (error) {
    await logAICall(userId, projectId, 'root_cause', prompt, null, null, error.message);
    throw error;
  }
}

// Step 5: Failure Score (Heuristic-based)
export function calculateFailureScore(signals, categorizedIssues, timeline, rootCauses) {
  let score = 0;

  // Signal frequency (0-30 points)
  const highSeveritySignals = signals.filter(s => s.severity === 'high').length;
  const mediumSeveritySignals = signals.filter(s => s.severity === 'medium').length;
  score += Math.min(highSeveritySignals * 3, 15);
  score += Math.min(mediumSeveritySignals * 1, 15);

  // Category spread (0-20 points)
  const categoriesWithIssues = Object.values(categorizedIssues).filter(arr => arr.length > 0).length;
  score += Math.min(categoriesWithIssues * 4, 20);

  // Timeline criticality (0-20 points)
  const criticalEvents = timeline.filter(e => e.severity === 'critical').length;
  const ignoredSignals = timeline.filter(e => e.ignored === true).length;
  score += Math.min(criticalEvents * 5, 15);
  score += Math.min(ignoredSignals * 2, 5);

  // Root cause impact (0-30 points)
  const highImpactRootCauses = rootCauses.filter(rc => rc.impact === 'high').length;
  score += Math.min(highImpactRootCauses * 10, 30);

  return Math.min(Math.max(score, 0), 100);
}

// Step 6: Generate AI Report
export async function generateReport(project, signals, categorizedIssues, timeline, rootCauses, failureScore, projectId, userId) {
  const prompt = `Generate a comprehensive post-mortem report for this project failure.

Project: ${project.name}
Description: ${project.description || 'N/A'}
Tech Stack: ${project.techStack || 'N/A'}

Failure Score: ${failureScore}/100

Root Causes:
${JSON.stringify(rootCauses, null, 2)}

Timeline Highlights:
${JSON.stringify(timeline.slice(0, 10), null, 2)}

Key Signals:
${JSON.stringify(signals.slice(0, 15), null, 2)}

Write a professional post-mortem report with these sections:

# Executive Summary
Brief overview of what failed and the failure score.

# What Failed
Clear description of the failure.

# Why It Failed
Explanation based on root causes.

# Timeline of Failure
Key events and when warning signals appeared.

# Warning Signals Ignored
Signals that were present but not acted upon.

# What Could Have Prevented This
Actionable recommendations based on root causes.

# Lessons Learned
Key takeaways for future projects.

Write in clear, professional language. Use markdown formatting. Be specific and evidence-based.`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.5,
      max_tokens: 2000
    });

    const report = completion.choices[0].message.content;

    await logAICall(userId, projectId, 'report', prompt, report, completion.usage?.total_tokens, null);

    return report;
  } catch (error) {
    await logAICall(userId, projectId, 'report', prompt, null, null, error.message);
    throw error;
  }
}

// Full Analysis Pipeline
// Orchestrates the full 6-step analysis pipeline (signals → categories → timeline → root causes → score → report)
// Falls back to DEMO_AI_MODE on OpenAI auth/model/quota/network errors to keep UX consistent.
export async function runFullAnalysis(projectId, userId, analysisId = null) {
  let analysisRecord = null;
  let project = null;

  try {
    // Ensure analysis record exists and mark as processing
    if (analysisId) {
      analysisRecord = await prisma.analysis.update({
        where: { id: analysisId },
        data: { status: 'processing' }
      });
    } else {
      analysisRecord = await prisma.analysis.create({
        data: {
          projectId,
          userId,
          status: 'processing'
        }
      });
    }

    project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { files: true }
    });

    if (!project || project.files.length === 0) {
      throw new Error('No files found for analysis');
    }

    // Step 1: Extract signals
    console.log('Step 1: Extracting signals...');
    const signals = await extractSignals(projectId, userId);

    // Step 2: Categorize
    console.log('Step 2: Categorizing issues...');
    const categorizedIssues = await categorizeIssues(signals, projectId, userId);

    // Step 3: Timeline
    console.log('Step 3: Reconstructing timeline...');
    const timeline = await reconstructTimeline(project, signals, categorizedIssues, projectId, userId);

    // Step 4: Root causes
    console.log('Step 4: Analyzing root causes...');
    const rootCauses = await analyzeRootCauses(project, signals, categorizedIssues, timeline, projectId, userId);

    // Step 5: Failure score
    console.log('Step 5: Calculating failure score...');
    const failureScore = calculateFailureScore(signals, categorizedIssues, timeline, rootCauses);

    // Step 6: Generate report
    console.log('Step 6: Generating report...');
    const aiReport = await generateReport(project, signals, categorizedIssues, timeline, rootCauses, failureScore, projectId, userId);

    // Update analysis
    const savedAnalysis = await prisma.analysis.update({
      where: { id: analysisRecord.id },
      data: {
        warningSignals: signals,
        categorizedIssues,
        timeline,
        rootCauses,
        failureScore,
        aiReport,
        status: 'completed',
        error: null
      }
    });

    return savedAnalysis;
  } catch (error) {
    // Demo fallback path for specific AI/network failures
    if (isDemoFallbackError(error)) {
      console.warn('DEMO_AI_MODE enabled due to AI error:', error?.message);
      const DEMO_AI_MODE = true;
      const fallbackProject =
        project ||
        (await prisma.project.findUnique({
          where: { id: projectId },
        })) || { name: 'Project' };

      const demo = generateDemoAnalysis(fallbackProject);
      // Attach executive insight into report for visibility
      const demoReport = `${demo.aiReport}\n\n---\nDEMO_AI_MODE=${DEMO_AI_MODE}\nExecutive Insight: ${demo.executiveInsight}`;

      // Ensure we have an analysis record to update
      if (!analysisRecord) {
        analysisRecord = await prisma.analysis.create({
          data: {
            projectId,
            userId,
            status: 'processing'
          }
        });
      }

      const savedAnalysis = await prisma.analysis.update({
        where: { id: analysisRecord.id },
        data: {
          warningSignals: demo.warningSignals,
          categorizedIssues: demo.categorizedIssues,
          timeline: demo.timeline,
          rootCauses: demo.rootCauses,
          failureScore: demo.failureScore,
          aiReport: demoReport,
          status: 'completed',
          error: 'DEMO_AI_MODE'
        }
      });

      return savedAnalysis;
    }

    console.error('Analysis error:', error);
    
    // Mark as failed for non-recoverable errors
    if (analysisRecord) {
      await prisma.analysis.update({
        where: { id: analysisRecord.id },
        data: {
          status: 'failed',
          error: error.message
        }
      });
    }

    throw error;
  }
}
