import 'dotenv/config';
import path from 'path';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { AuthRequest, requireAuth, requireRole, signToken } from './auth';
import { analyzeWorkspace, evaluateSubmission, EvalRule } from './evaluator';
import { generateAiAdvice } from './aiAdvisor';
import {
  addMemberSchema,
  adminCreateUserSchema,
  adminUpdateUserSchema,
  aiChatSchema,
  createClassSchema,
  gradeUpdateSchema,
  groupMessageSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  submitTaskSchema,
} from './validation';

const prisma = new PrismaClient();
export const app = express();
const PORT = Number(process.env.PORT) || 4000;
const ENABLE_DEMO_LOGIN = process.env.ENABLE_DEMO_LOGIN === 'true';
const TARGET_GRADE = process.env.TARGET_GRADE?.trim() || '5–6-sinf';

app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: false, // YouTube embeds & Blockly SVG require inline styles/frames
    crossOriginEmbedderPolicy: false,
  })
);

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      // Allow same-origin / server-to-server / curl without Origin header
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
        cb(null, true);
        return;
      }
      cb(new Error('CORS: Ushbu domenga ruxsat berilmagan'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '3mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Juda ko‘p so‘rov yuborildi. Biroz kutib qayta urining.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Kirish urinishlari chegaradan oshdi. 15 daqiqadan keyin urining.' },
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI so‘rovlar chegarasi to‘ldi. 1 daqiqadan keyin urining.' },
});

app.use('/api', apiLimiter);

// IDOR protection helpers
async function assertClassAccess(classId: string, userId: string, role: string): Promise<boolean> {
  if (role === 'ADMIN') return true;
  const cls = await prisma.class.findUnique({ where: { id: classId }, select: { teacherId: true } });
  if (!cls) return false;
  if (role === 'TEACHER') return cls.teacherId === userId;
  const member = await prisma.classMember.findUnique({
    where: { classId_studentId: { classId, studentId: userId } },
  });
  return Boolean(member);
}

async function assertTeacherOwnsClass(classId: string, userId: string, role: string): Promise<boolean> {
  if (role === 'ADMIN') return true;
  const cls = await prisma.class.findUnique({ where: { id: classId }, select: { teacherId: true } });
  return Boolean(cls && cls.teacherId === userId);
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'QADAM Scratch Platform API',
    aiMode: process.env.GEMINI_API_KEY ? 'gemini' : 'local',
    demoLoginEnabled: ENABLE_DEMO_LOGIN,
    targetGrade: TARGET_GRADE,
  });
});

// ==================== AUTH ====================
app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Login va parolni tekshiring' });
      return;
    }
    const { login, password } = parsed.data;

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

app.post('/api/auth/demo', authLimiter, async (req, res) => {
  if (!ENABLE_DEMO_LOGIN) {
    res.status(403).json({ error: 'Demo kirish ushbu muhitda o‘chirilgan' });
    return;
  }
  const roleChoice = req.body?.role === 'TEACHER' ? 'ustoz' : 'ali';
  const user = await prisma.user.findUnique({ where: { login: roleChoice } });
  if (!user || !user.isActive) {
    res.status(404).json({ error: 'Demo hisob topilmadi' });
    return;
  }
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
});

app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlarni to‘g‘ri kiriting' });
      return;
    }
    const { login, password, fullName } = parsed.data;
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
    const parsed = submitTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Topshiriq ma’lumotlari noto‘g‘ri' });
      return;
    }
    const { workspace, pseudocode, behavior } = parsed.data;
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
app.post('/api/ai/advice', requireAuth, aiLimiter, async (req: AuthRequest, res) => {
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
app.get('/api/teacher/dashboard', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req: AuthRequest, res) => {
  const isAdmin = req.user!.role === 'ADMIN';
  const classWhere = isAdmin ? {} : { teacherId: req.user!.userId };

  const classes = await prisma.class.findMany({
    where: classWhere,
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

  const allowedStudentIds = Array.from(
    new Set(classes.flatMap((c) => c.members.map((m) => m.studentId)))
  );

  const recentSubmissions = await prisma.submission.findMany({
    where: isAdmin ? {} : { studentId: { in: allowedStudentIds } },
    orderBy: { createdAt: 'desc' },
    take: 25,
    include: {
      student: { select: { id: true, fullName: true, login: true } },
      task: { select: { id: true, title: true } },
      assessment: true,
    },
  });

  const totalStudents = isAdmin ? await prisma.user.count({ where: { role: 'STUDENT' } }) : allowedStudentIds.length;
  const totalSubmissions = isAdmin
    ? await prisma.submission.count()
    : await prisma.submission.count({ where: { studentId: { in: allowedStudentIds } } });
  const assessments = await prisma.assessment.findMany({
    where: isAdmin ? {} : { submission: { studentId: { in: allowedStudentIds } } },
  });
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
  const parsed = gradeUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Baho noto‘g‘ri' });
    return;
  }

  // IDOR check: teacher may only grade students in their own classes
  if (req.user!.role !== 'ADMIN') {
    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: { submission: true },
    });
    if (!assessment) {
      res.status(404).json({ error: 'Baholash yozuvi topilmadi' });
      return;
    }
    const owns = await prisma.classMember.findFirst({
      where: { studentId: assessment.submission.studentId, class: { teacherId: req.user!.userId } },
    });
    if (!owns) {
      res.status(403).json({ error: 'Faqat o‘z guruhingiz o‘quvchilarini baholay olasiz' });
      return;
    }
  }

  const { score, teacherNote } = parsed.data;
  const updated = await prisma.assessment.update({
    where: { id },
    data: {
      score,
      teacherNote,
      reviewedBy: req.user!.fullName,
    },
  });
  res.json(updated);
});

// ==================== PROFILE ====================
app.get('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      submissions: { include: { assessment: true, task: true }, orderBy: { createdAt: 'desc' }, take: 15 },
      videoProgress: { where: { completed: true } },
      projects: { orderBy: { updatedAt: 'desc' }, take: 10 },
      activityLogs: { orderBy: { createdAt: 'desc' }, take: 12 },
      memberships: { include: { class: { include: { teacher: { select: { fullName: true } } } } } },
      taughtClasses: true,
    },
  });
  if (!user) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
    return;
  }

  const scores = user.submissions.map((s) => s.assessment?.score).filter((x): x is number => typeof x === 'number');
  const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  res.json({
    id: user.id,
    login: user.login,
    fullName: user.fullName,
    role: user.role,
    xp: user.xp,
    level: user.level,
    bio: user.bio,
    badges: JSON.parse(user.badges || '[]'),
    createdAt: user.createdAt,
    stats: {
      submissionsCount: user.submissions.length,
      avgScore,
      videosCompleted: user.videoProgress.length,
      projectsCount: user.projects.length,
      classesCount: user.role === 'TEACHER' ? user.taughtClasses.length : user.memberships.length,
    },
    classes:
      user.role === 'TEACHER'
        ? user.taughtClasses.map((c) => ({ id: c.id, name: c.name, academicYr: c.academicYr }))
        : user.memberships.map((m) => ({
            id: m.class.id,
            name: m.class.name,
            academicYr: m.class.academicYr,
            teacherName: m.class.teacher.fullName,
          })),
    recentActivities: user.activityLogs,
    recentSubmissions: user.submissions.slice(0, 6).map((s) => ({
      id: s.id,
      taskTitle: s.task.title,
      score: s.assessment?.score ?? 0,
      createdAt: s.createdAt,
    })),
  });
});

app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri' });
    return;
  }
  const { fullName, bio, newPassword } = parsed.data;
  const data: any = {};
  if (fullName) data.fullName = fullName;
  if (typeof bio === 'string') data.bio = bio;
  if (newPassword) {
    data.passwordHash = await bcrypt.hash(newPassword, 10);
  }

  const updated = await prisma.user.update({ where: { id: userId }, data });
  await prisma.activityLog.create({ data: { userId, action: 'UPDATE_PROFILE', target: updated.fullName } });

  res.json({
    id: updated.id,
    login: updated.login,
    fullName: updated.fullName,
    role: updated.role,
    xp: updated.xp,
    level: updated.level,
    bio: updated.bio,
    badges: JSON.parse(updated.badges || '[]'),
  });
});

// ==================== CLASSES & GROUP CHAT ====================
app.get('/api/students/all', requireAuth, requireRole('TEACHER', 'ADMIN'), async (_req, res) => {
  const students = await prisma.user.findMany({
    where: { role: 'STUDENT', isActive: true },
    orderBy: { fullName: 'asc' },
    select: { id: true, fullName: true, login: true, xp: true, level: true },
  });
  res.json(students);
});

app.get('/api/classes', requireAuth, async (req: AuthRequest, res) => {
  const { userId, role } = req.user!;
  const where =
    role === 'ADMIN'
      ? {}
      : role === 'TEACHER'
      ? { teacherId: userId }
      : { members: { some: { studentId: userId } } };

  const classes = await prisma.class.findMany({
    where,
    include: {
      teacher: { select: { id: true, fullName: true, login: true } },
      members: {
        include: {
          student: { select: { id: true, fullName: true, login: true, xp: true, level: true } },
        },
      },
      _count: { select: { messages: true } },
    },
    orderBy: { name: 'asc' },
  });

  res.json(
    classes.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      academicYr: c.academicYr,
      teacher: c.teacher,
      messagesCount: c._count.messages,
      members: c.members.map((m) => m.student),
    }))
  );
});

app.post('/api/classes', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req: AuthRequest, res) => {
  const parsed = createClassSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Guruh nomi noto‘g‘ri' });
    return;
  }
  const { name, description, academicYr } = parsed.data;
  const created = await prisma.class.create({
    data: {
      name,
      description,
      academicYr,
      teacherId: req.user!.userId,
    },
  });
  await prisma.activityLog.create({
    data: { userId: req.user!.userId, action: 'CREATE_CLASS', target: created.name },
  });
  res.status(201).json(created);
});

app.post('/api/classes/:classId/members', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req: AuthRequest, res) => {
  const classId = String(req.params.classId);
  if (!(await assertTeacherOwnsClass(classId, req.user!.userId, req.user!.role))) {
    res.status(403).json({ error: 'Faqat o‘zingiz boshqaradigan guruhga a’zo qo‘sha olasiz' });
    return;
  }
  const parsed = addMemberSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'O‘quvchi ma’lumoti noto‘g‘ri' });
    return;
  }
  const { studentId, login } = parsed.data;

  const student = studentId
    ? await prisma.user.findUnique({ where: { id: studentId } })
    : login
    ? await prisma.user.findUnique({ where: { login: login.toLowerCase() } })
    : null;

  if (!student) {
    res.status(404).json({ error: 'O‘quvchi topilmadi' });
    return;
  }

  await prisma.classMember.upsert({
    where: { classId_studentId: { classId, studentId: student.id } },
    update: {},
    create: { classId, studentId: student.id },
  });
  res.json({ ok: true, student: { id: student.id, fullName: student.fullName, login: student.login } });
});

app.delete('/api/classes/:classId/members/:studentId', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req: AuthRequest, res) => {
  const classId = String(req.params.classId);
  if (!(await assertTeacherOwnsClass(classId, req.user!.userId, req.user!.role))) {
    res.status(403).json({ error: 'Faqat o‘zingiz boshqaradigan guruhdan a’zo chiqara olasiz' });
    return;
  }
  const studentId = String(req.params.studentId);
  await prisma.classMember.deleteMany({ where: { classId, studentId } });
  res.json({ ok: true });
});

app.get('/api/classes/:classId/messages', requireAuth, async (req: AuthRequest, res) => {
  const classId = String(req.params.classId);
  if (!(await assertClassAccess(classId, req.user!.userId, req.user!.role))) {
    res.status(403).json({ error: 'Siz ushbu guruh a’zosi emassiz' });
    return;
  }
  const messages = await prisma.groupMessage.findMany({
    where: { classId },
    orderBy: { createdAt: 'asc' },
    take: 100,
    include: { sender: { select: { id: true, fullName: true, role: true } } },
  });
  res.json(messages);
});

app.post('/api/classes/:classId/messages', requireAuth, async (req: AuthRequest, res) => {
  const classId = String(req.params.classId);
  if (!(await assertClassAccess(classId, req.user!.userId, req.user!.role))) {
    res.status(403).json({ error: 'Siz ushbu guruhga xabar yoza olmaysiz' });
    return;
  }
  const parsed = groupMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Xabar matni noto‘g‘ri' });
    return;
  }
  const { content, isAnnouncement } = parsed.data;
  const canAnnounce = req.user!.role === 'TEACHER' || req.user!.role === 'ADMIN';
  const msg = await prisma.groupMessage.create({
    data: {
      classId,
      senderId: req.user!.userId,
      content,
      isAnnouncement: Boolean(canAnnounce && isAnnouncement),
    },
    include: { sender: { select: { id: true, fullName: true, role: true } } },
  });
  res.status(201).json(msg);
});

// ==================== STANDALONE AI CHAT ====================
app.post('/api/ai/chat', requireAuth, aiLimiter, async (req: AuthRequest, res) => {
  const parsed = aiChatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Savol matnini kiriting' });
    return;
  }
  const text = parsed.data.message;

  const role = req.user!.role;
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const systemHint =
        role === 'TEACHER'
          ? 'Sen informatika o‘qituvchisiga Scratch bo‘yicha dars rejasi, topshiriq va baholash g‘oyalari beruvchi o‘zbekcha AI metodistsan.'
          : 'Sen maktab o‘quvchisiga Scratch va algoritmlashni tushunarli, do‘stona va o‘zbek tilida (lotin) o‘rgatuvchi AI ustozsan.';
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemHint}\n\nSavol: ${text}` }] }],
            generationConfig: { temperature: 0.65, maxOutputTokens: 350 },
          }),
        }
      );
      if (resp.ok) {
        const data: any = await resp.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (reply) {
          res.json({ reply, source: 'gemini' });
          return;
        }
      }
    } catch {
      // fallback below
    }
  }

  const lower = text.toLowerCase();
  let reply =
    'Ajoyib savol! Algoritmlashda har qanday murakkab vazifani kichik qadamlarga (dekompozitsiya) bo‘lish eng muhim qoida. Qaysi Scratch bloki yoki mavzu bo‘yicha aniqroq tushuntirish kerak?';

  if (lower.includes('sikl') || lower.includes('takror')) {
    reply =
      'Sikl (takrorlanuvchi algoritm) bir xil harakatlarni qayta-qayta yozmasdan bajarish uchun kerak. Masalan, kvadrat chizish uchun 4 marta: «90 qadam yur» va «90° o‘ngga buril» bloklarini «4 marta takrorla» ichiga joylasangiz kifoya!';
  } else if (lower.includes('shart') || lower.includes('agar')) {
    reply =
      'Tarmoqlanuvchi algoritmda «agar ... bo‘lsa» bloki ishlatiladi. Masalan: agar «ball > 10» bo‘lsa — «G‘alaba!» deb ayt, aks holda — «Yana urinib ko‘r» deb ayt. Bu o‘yinlarga mantiq beradi.';
  } else if (lower.includes('o‘zgaruvchi') || lower.includes('ozgaruvchi') || lower.includes('ball')) {
    reply =
      'O‘zgaruvchi — ma’lumot (masalan, ball, vaqt yoki hayot soni) saqlaydigan nomlangan quti. Dastur boshida «ball ni 0 ga o‘rnat» qilib, har yutuqda «ball ni 1 ga o‘zgartir» blokini ishlating.';
  } else if (lower.includes('dars') || lower.includes('reja') || lower.includes('topshiriq')) {
    reply =
      '45 daqiqalik Scratch darsi uchun tavsiya: 5 daqiqa — muammoli savol, 10 daqiqa — video darslik va yangi blok namoyishi, 25 daqiqa — QADAM Studiyasida amaliy topshiriq (bloklar cheklangan rejimda), 5 daqiqa — natijalar va AI tahlilini muhokama qilish.';
  } else if (lower.includes('o‘yin') || lower.includes('oyin') || lower.includes('loyiha')) {
    reply =
      'Boshlang‘ich o‘yin g‘oyasi: «Xazina yig‘uvchi» — o‘q tugmalari bilan qahramonni yuriting, yulduzchaga tekkanda «ball» o‘zgaruvchisini +1 qiling va 5 ballga yetganda g‘alaba xabarini chiqaring!';
  }

  res.json({ reply, source: 'local' });
});

// ==================== VIDEO LESSONS LIBRARY (ATTRIBUTION & ORIGINAL) ====================
function normalizeVideoEmbedUrl(raw: string): string {
  const url = raw.trim();
  const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;
  const shortMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  return url;
}

app.get('/api/videos', requireAuth, async (_req, res) => {
  const videos = await prisma.videoLesson.findMany({ orderBy: [{ isOriginal: 'desc' }, { order: 'asc' }] });
  res.json(videos);
});

app.post('/api/videos', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req: AuthRequest, res) => {
  const { lessonNo, title, topic, videoUrl, source, author, authorUrl, isOriginal } = req.body;
  if (!title || !videoUrl) {
    res.status(400).json({ error: 'Video nomi va havolasi majburiy' });
    return;
  }
  const count = await prisma.videoLesson.count();
  const created = await prisma.videoLesson.create({
    data: {
      lessonNo: String(lessonNo || `${count + 1}-dars`).trim(),
      title: String(title).trim(),
      topic: String(topic || 'Umumiy').trim(),
      videoUrl: normalizeVideoEmbedUrl(String(videoUrl)),
      source: String(source || (isOriginal ? 'QADAM Studio' : 'YouTube')).trim(),
      author: String(author || req.user!.fullName).trim(),
      authorUrl: String(authorUrl || '').trim(),
      isOriginal: Boolean(isOriginal),
      order: count + 1,
    },
  });
  await prisma.activityLog.create({
    data: { userId: req.user!.userId, action: 'ADD_VIDEO', target: created.title },
  });
  res.status(201).json(created);
});

app.delete('/api/videos/:id', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req, res) => {
  await prisma.videoLesson.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});

// ==================== BMI 3-BOB: PRE/POST TEST, LIKERT SURVEY & CSV EXPORT ====================
app.get('/api/assessments/questions', requireAuth, async (req: AuthRequest, res) => {
  const testType = req.query.type === 'POST' ? 'POST' : 'PRE';
  const isStaff = req.user!.role === 'TEACHER' || req.user!.role === 'ADMIN';
  const qs = await prisma.testQuestion.findMany({ where: { testType }, orderBy: { order: 'asc' } });
  res.json(
    qs.map((q) => ({
      id: q.id,
      testType: q.testType,
      topic: q.topic,
      question: q.question,
      options: JSON.parse(q.options || '[]'),
      ...(isStaff ? { correctIndex: q.correctIndex } : {}),
    }))
  );
});

app.post('/api/assessments/questions', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req, res) => {
  const { testType, topic, question, options, correctIndex } = req.body;
  if (!question || !Array.isArray(options) || options.length < 2) {
    res.status(400).json({ error: 'Savol va kamida 2 ta javob varianti kiriting' });
    return;
  }
  const type = testType === 'POST' ? 'POST' : 'PRE';
  const count = await prisma.testQuestion.count({ where: { testType: type } });
  const created = await prisma.testQuestion.create({
    data: {
      testType: type,
      topic: String(topic || 'Algoritmlash').trim(),
      question: String(question).trim(),
      options: JSON.stringify(options.map((o: any) => String(o).trim())),
      correctIndex: Math.max(0, Math.min(options.length - 1, Number(correctIndex) || 0)),
      order: count + 1,
    },
  });
  res.status(201).json(created);
});

app.post('/api/assessments/submit', requireAuth, async (req: AuthRequest, res) => {
  const testType = req.body?.testType === 'POST' ? 'POST' : 'PRE';
  const answers: number[] = Array.isArray(req.body?.answers) ? req.body.answers.map(Number) : [];
  const qs = await prisma.testQuestion.findMany({ where: { testType }, orderBy: { order: 'asc' } });
  if (qs.length === 0) {
    res.status(400).json({ error: 'Test savollari topilmadi' });
    return;
  }

  let correctCnt = 0;
  qs.forEach((q, idx) => {
    if (answers[idx] === q.correctIndex) correctCnt += 1;
  });
  const score = Math.round((correctCnt / qs.length) * 100);

  const attempt = await prisma.testAttempt.create({
    data: {
      userId: req.user!.userId,
      testType,
      score,
      correctCnt,
      totalCnt: qs.length,
      answers: JSON.stringify(answers),
      isDemo: false,
    },
  });

  await prisma.activityLog.create({
    data: { userId: req.user!.userId, action: `TEST_${testType}`, target: `${score}% (${correctCnt}/${qs.length})` },
  });

  res.status(201).json(attempt);
});

app.get('/api/assessments/my', requireAuth, async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const [attempts, survey] = await Promise.all([
    prisma.testAttempt.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    prisma.surveyResponse.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }),
  ]);
  res.json({
    pre: attempts.find((a) => a.testType === 'PRE') || null,
    post: attempts.find((a) => a.testType === 'POST') || null,
    survey,
  });
});

app.post('/api/survey', requireAuth, async (req: AuthRequest, res) => {
  const interest = Math.max(1, Math.min(5, Number(req.body?.interest) || 5));
  const clarity = Math.max(1, Math.min(5, Number(req.body?.clarity) || 5));
  const usability = Math.max(1, Math.min(5, Number(req.body?.usability) || 5));
  const comment = String(req.body?.comment || '').trim().slice(0, 500);

  const saved = await prisma.surveyResponse.create({
    data: { userId: req.user!.userId, interest, clarity, usability, comment, isDemo: false },
  });
  await prisma.activityLog.create({
    data: { userId: req.user!.userId, action: 'LIKERT_SURVEY', target: `Qiziqish:${interest} Tushunarli:${clarity} Qulay:${usability}` },
  });
  res.status(201).json(saved);
});

app.get('/api/analytics/effectiveness', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req, res) => {
  const includeDemo = req.query.includeDemo === 'true';
  const demoFilter = includeDemo ? {} : { isDemo: false };

  const [students, attempts, surveys, submissions] = await Promise.all([
    prisma.user.findMany({
      where: { role: 'STUDENT', ...(includeDemo ? {} : { isDemo: false }) },
      select: { id: true, fullName: true, login: true, xp: true, level: true, isDemo: true },
    }),
    prisma.testAttempt.findMany({ where: demoFilter, orderBy: { createdAt: 'desc' } }),
    prisma.surveyResponse.findMany({ where: demoFilter }),
    prisma.submission.findMany({ where: demoFilter, include: { assessment: true, task: true } }),
  ]);

  const studentRows = students.map((st, idx) => {
    const pre = attempts.find((a) => a.userId === st.id && a.testType === 'PRE');
    const post = attempts.find((a) => a.userId === st.id && a.testType === 'POST');
    const stSubs = submissions.filter((s) => s.studentId === st.id);
    const taskAvg =
      stSubs.length > 0
        ? Math.round(stSubs.reduce((sum, s) => sum + (s.assessment?.score ?? 0), 0) / stSubs.length)
        : 0;
    return {
      anonId: `STD-${String(idx + 1).padStart(3, '0')}`,
      id: st.id,
      fullName: st.fullName,
      preScore: pre?.score ?? null,
      postScore: post?.score ?? null,
      delta: pre && post ? post.score - pre.score : null,
      taskAvg,
      submissionsCount: stSubs.length,
    };
  });

  const preScores = studentRows.map((r) => r.preScore).filter((x): x is number => x !== null);
  const postScores = studentRows.map((r) => r.postScore).filter((x): x is number => x !== null);
  const preAvg = preScores.length > 0 ? Math.round(preScores.reduce((a, b) => a + b, 0) / preScores.length) : 0;
  const postAvg = postScores.length > 0 ? Math.round(postScores.reduce((a, b) => a + b, 0) / postScores.length) : 0;
  const growthPct = preAvg > 0 ? Math.round(((postAvg - preAvg) / preAvg) * 100) : postAvg - preAvg;

  const avgLikert = (field: 'interest' | 'clarity' | 'usability') =>
    surveys.length > 0 ? Number((surveys.reduce((s, r) => s + r[field], 0) / surveys.length).toFixed(2)) : 0;

  // Eng ko'p xato qilingan topshiriqlar
  const taskStatsMap = new Map<string, { title: string; scores: number[]; attempts: number }>();
  for (const s of submissions) {
    const entry = taskStatsMap.get(s.taskId) || { title: s.task.title, scores: [], attempts: 0 };
    entry.scores.push(s.assessment?.score ?? 0);
    entry.attempts += 1;
    taskStatsMap.set(s.taskId, entry);
  }
  const hardestTasks = Array.from(taskStatsMap.values())
    .map((t) => ({
      title: t.title,
      attempts: t.attempts,
      avgScore: Math.round(t.scores.reduce((a, b) => a + b, 0) / t.scores.length),
    }))
    .sort((a, b) => a.avgScore - b.avgScore)
    .slice(0, 5);

  res.json({
    summary: {
      preAvg,
      postAvg,
      growthPct,
      preCount: preScores.length,
      postCount: postScores.length,
      surveyCount: surveys.length,
      likert: {
        interest: avgLikert('interest'),
        clarity: avgLikert('clarity'),
        usability: avgLikert('usability'),
      },
    },
    students: studentRows,
    hardestTasks,
  });
});

app.get('/api/analytics/export.csv', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req, res) => {
  const anonymous = req.query.anonymous === 'true';
  const includeDemo = req.query.includeDemo === 'true';
  const demoFilter = includeDemo ? {} : { isDemo: false };

  const [students, attempts, surveys] = await Promise.all([
    prisma.user.findMany({
      where: { role: 'STUDENT', ...(includeDemo ? {} : { isDemo: false }) },
      orderBy: { fullName: 'asc' },
    }),
    prisma.testAttempt.findMany({ where: demoFilter, orderBy: { createdAt: 'desc' } }),
    prisma.surveyResponse.findMany({ where: demoFilter, orderBy: { createdAt: 'desc' } }),
  ]);

  const header = [
    anonymous ? 'Oquvchi_ID' : 'F_I_Sh',
    'Pre_Test_Ball',
    'Post_Test_Ball',
    'Osish_Farqi',
    'Likert_Qiziqish',
    'Likert_Tushunarlilik',
    'Likert_Qulaylik',
    'XP',
  ];

  const rows = students.map((st, idx) => {
    const pre = attempts.find((a) => a.userId === st.id && a.testType === 'PRE');
    const post = attempts.find((a) => a.userId === st.id && a.testType === 'POST');
    const srv = surveys.find((s) => s.userId === st.id);
    const nameOrId = anonymous ? `STD-${String(idx + 1).padStart(3, '0')}` : `"${st.fullName.replace(/"/g, '""')}"`;
    const delta = pre && post ? post.score - pre.score : '';
    return [
      nameOrId,
      pre?.score ?? '',
      post?.score ?? '',
      delta,
      srv?.interest ?? '',
      srv?.clarity ?? '',
      srv?.usability ?? '',
      st.xp,
    ].join(',');
  });

  // UTF-8 BOM for proper Uzbek Latin rendering in Microsoft Excel
  const csv = '\uFEFF' + [header.join(','), ...rows].join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="qadam_natijalar_${anonymous ? 'anonim' : 'toliq'}.csv"`);
  res.send(csv);
});

app.post('/api/admin/clear-demo', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  const [delSubs, delTests, delSurveys] = await Promise.all([
    prisma.submission.deleteMany({ where: { isDemo: true } }),
    prisma.testAttempt.deleteMany({ where: { isDemo: true } }),
    prisma.surveyResponse.deleteMany({ where: { isDemo: true } }),
  ]);
  await prisma.activityLog.create({
    data: {
      userId: req.user!.userId,
      action: 'CLEAR_DEMO_DATA',
      target: `Subs:${delSubs.count} Tests:${delTests.count} Surveys:${delSurveys.count}`,
    },
  });
  res.json({ ok: true, deleted: { submissions: delSubs.count, tests: delTests.count, surveys: delSurveys.count } });
});

// ==================== ADMIN CONSOLE ====================
app.get('/api/admin/overview', requireAuth, requireRole('ADMIN'), async (_req, res) => {
  const [users, classes, submissionsCount, messagesCount, assessments, auditLogs] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, login: true, fullName: true, role: true, xp: true, level: true, isActive: true, createdAt: true },
    }),
    prisma.class.findMany({
      include: { teacher: { select: { fullName: true } }, _count: { select: { members: true, messages: true } } },
    }),
    prisma.submission.count(),
    prisma.groupMessage.count(),
    prisma.assessment.findMany({ select: { score: true } }),
    prisma.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { user: { select: { fullName: true, role: true } } },
    }),
  ]);

  const avgScore =
    assessments.length > 0 ? Math.round(assessments.reduce((a, b) => a + b.score, 0) / assessments.length) : 0;

  res.json({
    stats: {
      totalUsers: users.length,
      studentsCount: users.filter((u) => u.role === 'STUDENT').length,
      teachersCount: users.filter((u) => u.role === 'TEACHER').length,
      adminsCount: users.filter((u) => u.role === 'ADMIN').length,
      classesCount: classes.length,
      submissionsCount,
      messagesCount,
      avgScore,
    },
    users,
    classes: classes.map((c) => ({
      id: c.id,
      name: c.name,
      academicYr: c.academicYr,
      teacherName: c.teacher.fullName,
      membersCount: c._count.members,
      messagesCount: c._count.messages,
    })),
    auditLogs: auditLogs.map((l) => ({
      id: l.id,
      userName: l.user.fullName,
      userRole: l.user.role,
      action: l.action,
      target: l.target,
      createdAt: l.createdAt,
    })),
  });
});

app.post('/api/admin/users', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  const parsed = adminCreateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Foydalanuvchi ma’lumotlari noto‘g‘ri' });
    return;
  }
  const { login, password, fullName, role } = parsed.data;
  const cleanLogin = login.toLowerCase();
  const exists = await prisma.user.findUnique({ where: { login: cleanLogin } });
  if (exists) {
    res.status(409).json({ error: 'Bu login allaqachon mavjud' });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const created = await prisma.user.create({
    data: {
      login: cleanLogin,
      passwordHash,
      fullName,
      role,
      badges: JSON.stringify([]),
    },
  });
  await prisma.activityLog.create({
    data: { userId: req.user!.userId, action: 'ADMIN_CREATE_USER', target: `${created.fullName} (${role})` },
  });
  res.status(201).json({ id: created.id, login: created.login, fullName: created.fullName, role: created.role, isActive: created.isActive });
});

app.patch('/api/admin/users/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const parsed = adminUpdateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri' });
    return;
  }
  const { role, isActive, fullName } = parsed.data;
  const data: any = {};
  if (role) data.role = role;
  if (typeof isActive === 'boolean') data.isActive = isActive;
  if (fullName) data.fullName = fullName;

  const updated = await prisma.user.update({ where: { id }, data });
  await prisma.activityLog.create({
    data: { userId: req.user!.userId, action: 'ADMIN_UPDATE_USER', target: `${updated.fullName} (${updated.role})` },
  });
  res.json({ id: updated.id, login: updated.login, fullName: updated.fullName, role: updated.role, isActive: updated.isActive });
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

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`QADAM Server ishga tushdi: http://localhost:${PORT}`);
  });
}
