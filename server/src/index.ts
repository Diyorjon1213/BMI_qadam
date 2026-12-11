import 'dotenv/config';
import path from 'path';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { AuthRequest, requireAuth, requireRole, signToken } from './auth';
import { analyzeWorkspace, evaluateSubmission, EvalRule } from './evaluator';
import { generateAiAdvice } from './aiAdvisor';

const prisma = new PrismaClient();
const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'QADAM Scratch Platform API', aiMode: process.env.GEMINI_API_KEY ? 'gemini' : 'local' });
});

// ==================== AUTH ====================
app.post('/api/auth/login', async (req, res) => {
  try {
    const { login, password } = req.body;
    if (!login || !password) {
      res.status(400).json({ error: 'Login va parolni kiriting' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { login: String(login).trim().toLowerCase() } });
    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Login yoki parol noto‘g‘ri' });
      return;
    }

    const valid = await bcrypt.compare(String(password), user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Login yoki parol noto‘g‘ri' });
      return;
    }

    await prisma.activityLog.create({
      data: { userId: user.id, action: 'LOGIN', target: user.role },
    });

    const token = signToken({ userId: user.id, role: user.role, fullName: user.fullName });
    res.json({
      token,
      user: {
        id: user.id,
        login: user.login,
        fullName: user.fullName,
        role: user.role,
        xp: user.xp,
        level: user.level,
        badges: JSON.parse(user.badges || '[]'),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server xatoligi' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { login, password, fullName } = req.body;
    if (!login || !password || !fullName) {
      res.status(400).json({ error: 'Barcha maydonlarni to‘ldiring' });
      return;
    }
    const cleanLogin = String(login).trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { login: cleanLogin } });
    if (exists) {
      res.status(409).json({ error: 'Bu login allaqachon band' });
      return;
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await prisma.user.create({
      data: {
        login: cleanLogin,
        passwordHash,
        fullName: String(fullName).trim(),
        role: 'STUDENT',
        xp: 50,
        level: 1,
        badges: JSON.stringify(['Yangi A’zo']),
      },
    });

    const token = signToken({ userId: user.id, role: user.role, fullName: user.fullName });
    res.status(201).json({
      token,
      user: {
        id: user.id,
        login: user.login,
        fullName: user.fullName,
        role: user.role,
        xp: user.xp,
        level: user.level,
        badges: JSON.parse(user.badges || '[]'),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ro‘yxatdan o‘tishda xatolik' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
  if (!user) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
    return;
  }
  res.json({
    id: user.id,
    login: user.login,
    fullName: user.fullName,
    role: user.role,
    xp: user.xp,
    level: user.level,
    badges: JSON.parse(user.badges || '[]'),
  });
});

// ==================== MODULES & LESSONS ====================
app.get('/api/modules', requireAuth, async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const modules = await prisma.module.findMany({
    orderBy: { order: 'asc' },
    include: {
      lessons: {
        orderBy: { order: 'asc' },
        include: {
          tasks: {
            orderBy: { order: 'asc' },
            include: {
              submissions: {
                where: { studentId: userId },
                orderBy: { createdAt: 'desc' },
                take: 1,
                include: { assessment: true },
              },
            },
          },
          videoProgress: {
            where: { userId },
          },
        },
      },
    },
  });

  const formatted = modules.map((m) => ({
    ...m,
    lessons: m.lessons.map((l) => ({
      ...l,
      videoChapters: JSON.parse(l.videoChapters || '[]'),
      videoCompleted: l.videoProgress[0]?.completed ?? false,
      tasks: l.tasks.map((t) => ({
        ...t,
        steps: JSON.parse(t.steps || '[]'),
        allowedBlocks: JSON.parse(t.allowedBlocks || '[]'),
        rules: JSON.parse(t.rules || '[]'),
        bestScore: t.submissions[0]?.assessment?.score ?? null,
        latestSubmissionId: t.submissions[0]?.id ?? null,
      })),
    })),
  }));

  res.json(formatted);
});

app.post('/api/lessons/:lessonId/video-complete', requireAuth, async (req: AuthRequest, res) => {
  const lessonId = String(req.params.lessonId);
  const userId = req.user!.userId;

  await prisma.videoProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    update: { completed: true },
    create: { userId, lessonId, completed: true, watchedSecs: 180 },
  });

  // +20 XP for finishing video lesson
  const user = await prisma.user.update({
    where: { id: userId },
    data: { xp: { increment: 20 } },
  });

  await prisma.activityLog.create({
    data: { userId, action: 'VIDEO_COMPLETE', target: lessonId },
  });

  res.json({ ok: true, xp: user.xp });
});

// Teacher/Admin: add or update lesson video URL
app.patch('/api/lessons/:lessonId/video', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req, res) => {
  const lessonId = String(req.params.lessonId);
  const { videoUrl } = req.body;
  const lesson = await prisma.lesson.update({
    where: { id: lessonId },
    data: { videoUrl: String(videoUrl || '') },
  });
  res.json(lesson);
});

// ==================== SUBMISSIONS & EVALUATION ====================
app.post('/api/tasks/:taskId/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const taskId = String(req.params.taskId);
    const { workspace, pseudocode, behavior } = req.body;
    const userId = req.user!.userId;

    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task) {
      res.status(404).json({ error: 'Topshiriq topilmadi' });
      return;
    }

    const prevCount = await prisma.submission.count({ where: { taskId, studentId: userId } });
    const attempt = prevCount + 1;

    const rules: EvalRule[] = JSON.parse(task.rules || '[]');
    const result = evaluateSubmission(workspace, rules, attempt, behavior || {});

    const submission = await prisma.submission.create({
      data: {
        taskId,
        studentId: userId,
        workspace: JSON.stringify(workspace || {}),
        pseudocode: String(pseudocode || ''),
        status: 'DONE',
        attempt,
        assessment: {
          create: {
            score: result.score,
            profile: JSON.stringify(result.profile),
            feedback: JSON.stringify(result.feedback),
          },
        },
      },
      include: { assessment: true },
    });

    // Reward XP if passed (>= 70)
    let xpEarned = 0;
    let updatedUser = await prisma.user.findUnique({ where: { id: userId } });
    if (result.score >= 70 && updatedUser) {
      xpEarned = Math.round((task.xpReward * result.score) / 100);
      const newXp = updatedUser.xp + xpEarned;
      const newLevel = Math.max(1, Math.floor(newXp / 100) + 1);
      const badges: string[] = JSON.parse(updatedUser.badges || '[]');
      if (result.score === 100 && !badges.includes('Mukammal Yechim')) {
        badges.push('Mukammal Yechim');
      }
      if (result.profile.loops && !badges.includes('Sikl Ustasi')) {
        badges.push('Sikl Ustasi');
      }
      updatedUser = await prisma.user.update({
        where: { id: userId },
        data: { xp: newXp, level: newLevel, badges: JSON.stringify(badges) },
      });
    }

    await prisma.activityLog.create({
      data: { userId, action: 'SUBMIT_TASK', target: `${task.title} (${result.score}%)` },
    });

    res.json({
      submissionId: submission.id,
      attempt,
      score: result.score,
      profile: result.profile,
      feedback: result.feedback,
      xpEarned,
      userXp: updatedUser?.xp ?? 0,
      userLevel: updatedUser?.level ?? 1,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Baholashda xatolik yuz berdi' });
  }
});

// ==================== AI ADVISOR ====================
app.post('/api/ai/advice', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { taskId, taskTitle, taskStatement, workspace, pseudocode, question, attempt } = req.body;
    let rules: EvalRule[] = [];
    let title = taskTitle || 'Erkin Scratch loyihasi';
    let statement = taskStatement || 'O‘zingizning ijodiy algoritmingizni tuzing.';

    if (taskId) {
      const task = await prisma.task.findUnique({ where: { id: taskId } });
      if (task) {
        title = task.title;
        statement = task.statement;
        rules = JSON.parse(task.rules || '[]');
      }
    }

    const profile = analyzeWorkspace(workspace);
    const advice = await generateAiAdvice({
      taskTitle: title,
      taskStatement: statement,
      pseudocode: String(pseudocode || ''),
      profile,
      rules,
      userQuestion: question ? String(question) : undefined,
      attempt: Number(attempt) || 1,
    });

    res.json({ ...advice, profile });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'AI maslahatchi bilan bog‘lanishda xatolik' });
  }
});

// ==================== GAMES XP REWARD ====================
app.post('/api/games/complete', requireAuth, async (req: AuthRequest, res) => {
  const { gameId, levelName, xpReward = 40 } = req.body;
  const userId = req.user!.userId;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
    return;
  }

  const newXp = user.xp + Number(xpReward);
  const newLevel = Math.max(1, Math.floor(newXp / 100) + 1);
  const badges: string[] = JSON.parse(user.badges || '[]');
  if (gameId === 'maze' && !badges.includes('Xazina Ovchisi')) badges.push('Xazina Ovchisi');
  if (gameId === 'debug' && !badges.includes('Xato Ovchisi')) badges.push('Xato Ovchisi');
  if (gameId === 'draw' && !badges.includes('Naqsh Ustasi')) badges.push('Naqsh Ustasi');

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { xp: newXp, level: newLevel, badges: JSON.stringify(badges) },
  });

  await prisma.activityLog.create({
    data: { userId, action: 'GAME_COMPLETE', target: `${gameId}:${levelName}` },
  });

  res.json({ xp: updated.xp, level: updated.level, badges });
});

// ==================== FREE PROJECTS (SANDBOX) ====================
app.get('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  const projects = await prisma.project.findMany({
    where: { authorId: req.user!.userId },
    orderBy: { updatedAt: 'desc' },
  });
  res.json(projects);
});

app.post('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  const { id, title, workspace } = req.body;
  const authorId = req.user!.userId;

  if (id) {
    const existing = await prisma.project.findFirst({ where: { id, authorId } });
    if (existing) {
      const updated = await prisma.project.update({
        where: { id },
        data: { title: title || existing.title, workspace: JSON.stringify(workspace || {}) },
      });
      res.json(updated);
      return;
    }
  }

  const created = await prisma.project.create({
    data: {
      authorId,
      title: String(title || 'Mening Scratch loyiham'),
      workspace: JSON.stringify(workspace || {}),
    },
  });
  res.status(201).json(created);
});

// ==================== LEADERBOARD ====================
app.get('/api/leaderboard', requireAuth, async (_req, res) => {
  const topStudents = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    orderBy: { xp: 'desc' },
    take: 15,
    select: { id: true, fullName: true, login: true, xp: true, level: true, badges: true },
  });
  res.json(
    topStudents.map((s) => ({
      ...s,
      badges: JSON.parse(s.badges || '[]'),
    }))
  );
});

// ==================== TEACHER & ADMIN DASHBOARD ====================
app.get('/api/teacher/dashboard', requireAuth, requireRole('TEACHER', 'ADMIN'), async (_req, res) => {
  const classes = await prisma.class.findMany({
    include: {
      members: {
        include: {
          student: {
            include: {
              submissions: {
                include: { assessment: true, task: true },
                orderBy: { createdAt: 'desc' },
              },
            },
          },
        },
      },
      assignments: { include: { task: true } },
    },
  });

  const recentSubmissions = await prisma.submission.findMany({
    orderBy: { createdAt: 'desc' },
    take: 25,
    include: {
      student: { select: { id: true, fullName: true, login: true } },
      task: { select: { id: true, title: true } },
      assessment: true,
    },
  });

  const totalStudents = await prisma.user.count({ where: { role: 'STUDENT' } });
  const totalSubmissions = await prisma.submission.count();
  const assessments = await prisma.assessment.findMany();
  const avgScore =
    assessments.length > 0 ? Math.round(assessments.reduce((s, a) => s + a.score, 0) / assessments.length) : 0;

  res.json({
    stats: {
      totalStudents,
      totalSubmissions,
      avgScore,
      activeClasses: classes.length,
    },
    classes: classes.map((c) => ({
      id: c.id,
      name: c.name,
      academicYr: c.academicYr,
      studentCount: c.members.length,
      students: c.members.map((m) => {
        const scores = m.student.submissions.map((s) => s.assessment?.score ?? 0);
        const avg = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
        return {
          id: m.student.id,
          fullName: m.student.fullName,
          login: m.student.login,
          xp: m.student.xp,
          level: m.student.level,
          submissionsCount: m.student.submissions.length,
          avgScore: avg,
        };
      }),
    })),
    recentSubmissions: recentSubmissions.map((s) => ({
      id: s.id,
      studentName: s.student.fullName,
      taskTitle: s.task.title,
      attempt: s.attempt,
      createdAt: s.createdAt,
      pseudocode: s.pseudocode,
      score: s.assessment?.score ?? 0,
      teacherNote: s.assessment?.teacherNote ?? '',
      assessmentId: s.assessment?.id ?? null,
    })),
  });
});

app.patch('/api/teacher/assessments/:id', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const { score, teacherNote } = req.body;
  const updated = await prisma.assessment.update({
    where: { id },
    data: {
      score: Math.max(0, Math.min(100, Number(score))),
      teacherNote: String(teacherNote || ''),
      reviewedBy: req.user!.fullName,
    },
  });
  res.json(updated);
});

// Serve built React frontend in production / single-service deploy
const clientDistCandidates = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(__dirname, '../../../client/dist'),
];
const clientDist = clientDistCandidates.find((p) => fs.existsSync(p));
if (clientDist) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`QADAM Server ishga tushdi: http://localhost:${PORT}`);
});
