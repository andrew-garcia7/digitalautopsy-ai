import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate } from '../middleware/auth.js';
import { runFullAnalysis } from '../services/aiService.js';

const router = express.Router();
const prisma = new PrismaClient();

router.use(authenticate);

// Start analysis (queued -> processing -> completed)
router.post('/:projectId/start', async (req, res, next) => {
  try {
    const { projectId } = req.params;

    // Verify project ownership
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        userId: req.user.id
      },
      include: { files: true }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (project.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded. Please upload files before analysis.' });
    }

    // Prevent multiple simultaneous runs
    const existingAnalysis = await prisma.analysis.findFirst({
      where: {
        projectId,
        userId: req.user.id,
        status: { in: ['processing', 'queued'] }
      }
    });

    if (existingAnalysis) {
      return res.status(400).json({ error: 'Analysis already in progress' });
    }

    // Create queued analysis entry
    const queued = await prisma.analysis.create({
      data: {
        projectId,
        userId: req.user.id,
        status: 'queued'
      }
    });

    // Run analysis asynchronously
    runFullAnalysis(projectId, req.user.id, queued.id)
      .then(() => {
        console.log(`Analysis completed for project ${projectId}`);
      })
      .catch((err) => {
        console.error(`Analysis failed for project ${projectId}:`, err);
      });

    res.json({ message: 'Analysis queued', projectId, analysisId: queued.id });
  } catch (error) {
    next(error);
  }
});

// Get analysis results
router.get('/:projectId', async (req, res, next) => {
  try {
    const { projectId } = req.params;

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        userId: req.user.id
      }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const analysis = await prisma.analysis.findFirst({
      where: {
        projectId,
        userId: req.user.id
      },
      orderBy: { createdAt: 'desc' }
    });

    if (!analysis) {
      return res.status(404).json({ error: 'No analysis found' });
    }

    res.json({ analysis });
  } catch (error) {
    next(error);
  }
});

// Get all analyses for a project
router.get('/:projectId/all', async (req, res, next) => {
  try {
    const { projectId } = req.params;

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        userId: req.user.id
      }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const analyses = await prisma.analysis.findMany({
      where: {
        projectId,
        userId: req.user.id
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ analyses });
  } catch (error) {
    next(error);
  }
});

export default router;
