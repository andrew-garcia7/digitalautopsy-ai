import express from 'express';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

router.use(authenticate);

const createProjectSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  techStack: z.string().optional(),
  timeline: z.string().optional()
});

// Get all projects for current user
router.get('/', async (req, res, next) => {
  try {
    const projects = await prisma.project.findMany({
      where: { userId: req.user.id },
      include: {
        files: {
          select: {
            id: true,
            filename: true,
            fileType: true,
            createdAt: true
          }
        },
        analyses: {
          orderBy: { createdAt: 'desc' },
          take: 1,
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

// Get single project
router.get('/:id', async (req, res, next) => {
  try {
    const project = await prisma.project.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      },
      include: {
        files: {
          orderBy: { createdAt: 'desc' }
        },
        analyses: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    res.json({ project });
  } catch (error) {
    next(error);
  }
});

// Create project
router.post('/', async (req, res, next) => {
  try {
    const data = createProjectSchema.parse(req.body);

    const project = await prisma.project.create({
      data: {
        ...data,
        userId: req.user.id
      },
      include: {
        files: true,
        analyses: true
      }
    });

    res.status(201).json({ project });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    next(error);
  }
});

// Update project
router.put('/:id', async (req, res, next) => {
  try {
    const project = await prisma.project.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const data = createProjectSchema.partial().parse(req.body);

    const updated = await prisma.project.update({
      where: { id: req.params.id },
      data
    });

    res.json({ project: updated });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    next(error);
  }
});

// Delete project
router.delete('/:id', async (req, res, next) => {
  try {
    const project = await prisma.project.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    await prisma.project.delete({
      where: { id: req.params.id }
    });

    res.json({ message: 'Project deleted' });
  } catch (error) {
    next(error);
  }
});

// Upload files
router.post('/:id/files', async (req, res, next) => {
  try {
    const project = await prisma.project.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const files = Array.isArray(req.files.files) ? req.files.files : [req.files.files];
    const fileType = req.body.fileType || 'error_log';

    const uploadedFiles = await Promise.all(
      files.map(async (file) => {
        const content = file.data.toString('utf-8');
        return prisma.file.create({
          data: {
            projectId: project.id,
            filename: file.name,
            fileType,
            content
          }
        });
      })
    );

    res.status(201).json({ files: uploadedFiles });
  } catch (error) {
    next(error);
  }
});

// Delete file
router.delete('/files/:fileId', async (req, res, next) => {
  try {
    const file = await prisma.file.findUnique({
      where: { id: req.params.fileId },
      include: { project: true }
    });

    if (!file || file.project.userId !== req.user.id) {
      return res.status(404).json({ error: 'File not found' });
    }

    await prisma.file.delete({
      where: { id: req.params.fileId }
    });

    res.json({ message: 'File deleted' });
  } catch (error) {
    next(error);
  }
});

export default router;

