import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

router.use(authenticate);
router.use(requireAdmin);

// Get all projects
router.get('/projects', async (req, res, next) => {
  try {
    const projects = await prisma.project.findMany({
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true
          }
        },
        files: {
          select: {
            id: true,
            filename: true,
            fileType: true
          }
        },
        analyses: {
          select: {
            id: true,
            status: true,
            failureScore: true,
            createdAt: true
          }
        },
        _count: {
          select: {
            files: true,
            analyses: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ projects });
  } catch (error) {
    next(error);
  }
});

// Get all users
router.get('/users', async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        _count: {
          select: {
            projects: true,
            analyses: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ users });
  } catch (error) {
    next(error);
  }
});

// Get analytics
router.get('/analytics', async (req, res, next) => {
  try {
    const [
      totalProjects,
      totalUsers,
      totalAnalyses,
      completedAnalyses,
      avgFailureScore,
      aiCallLogs
    ] = await Promise.all([
      prisma.project.count(),
      prisma.user.count(),
      prisma.analysis.count(),
      prisma.analysis.count({ where: { status: 'completed' } }),
      prisma.analysis.aggregate({
        where: { status: 'completed', failureScore: { not: null } },
        _avg: { failureScore: true }
      }),
      prisma.aICallLog.groupBy({
        by: ['step'],
        _count: { id: true },
        _sum: { tokens: true }
      })
    ]);

    res.json({
      stats: {
        totalProjects,
        totalUsers,
        totalAnalyses,
        completedAnalyses,
        failedAnalyses: totalAnalyses - completedAnalyses,
        avgFailureScore: avgFailureScore._avg.failureScore || 0
      },
      aiUsage: aiCallLogs.map(log => ({
        step: log.step,
        count: log._count.id,
        totalTokens: log._sum.tokens || 0
      }))
    });
  } catch (error) {
    next(error);
  }
});

// Get AI call logs
router.get('/ai-logs', async (req, res, next) => {
  try {
    const { limit = 100, step } = req.query;

    const logs = await prisma.aICallLog.findMany({
      where: step ? { step } : {},
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit)
    });

    res.json({ logs });
  } catch (error) {
    next(error);
  }
});

export default router;

