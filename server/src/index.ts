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
  const { fullName, bio, newPassword } = req.body;
  const data: any = {};
  if (typeof fullName === 'string' && fullName.trim().length >= 2) data.fullName = fullName.trim();
  if (typeof bio === 'string') data.bio = bio.trim().slice(0, 240);
  if (typeof newPassword === 'string' && newPassword.trim().length >= 6) {
    data.passwordHash = await bcrypt.hash(newPassword.trim(), 10);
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
  const { name, description, academicYr } = req.body;
  if (!name || !String(name).trim()) {
    res.status(400).json({ error: 'Guruh nomini kiriting' });
    return;
  }
  const created = await prisma.class.create({
    data: {
      name: String(name).trim(),
      description: String(description || '').trim(),
      academicYr: String(academicYr || '2026–2027').trim(),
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
  const { studentId, login } = req.body;

  const student = studentId
    ? await prisma.user.findUnique({ where: { id: String(studentId) } })
    : login
    ? await prisma.user.findUnique({ where: { login: String(login).trim().toLowerCase() } })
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

app.delete('/api/classes/:classId/members/:studentId', requireAuth, requireRole('TEACHER', 'ADMIN'), async (req, res) => {
  const classId = String(req.params.classId);
  const studentId = String(req.params.studentId);
  await prisma.classMember.deleteMany({ where: { classId, studentId } });
  res.json({ ok: true });
});

app.get('/api/classes/:classId/messages', requireAuth, async (req, res) => {
  const classId = String(req.params.classId);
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
  const { content, isAnnouncement } = req.body;
  if (!content || !String(content).trim()) {
    res.status(400).json({ error: 'Xabar matni bo‘sh bo‘lishi mumkin emas' });
    return;
  }
  const canAnnounce = req.user!.role === 'TEACHER' || req.user!.role === 'ADMIN';
  const msg = await prisma.groupMessage.create({
    data: {
      classId,
      senderId: req.user!.userId,
      content: String(content).trim().slice(0, 1000),
      isAnnouncement: Boolean(canAnnounce && isAnnouncement),
    },
    include: { sender: { select: { id: true, fullName: true, role: true } } },
  });
  res.status(201).json(msg);
});

// ==================== STANDALONE AI CHAT ====================
app.post('/api/ai/chat', requireAuth, async (req: AuthRequest, res) => {
  const { message } = req.body;
  const text = String(message || '').trim();
  if (!text) {
    res.status(400).json({ error: 'Savol matnini kiriting' });
    return;
  }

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
  const { login, password, fullName, role } = req.body;
  if (!login || !password || !fullName) {
    res.status(400).json({ error: 'Login, parol va F.I.Sh. majburiy' });
    return;
  }
  const cleanLogin = String(login).trim().toLowerCase();
  const exists = await prisma.user.findUnique({ where: { login: cleanLogin } });
  if (exists) {
    res.status(409).json({ error: 'Bu login allaqachon mavjud' });
    return;
  }
  const safeRole = ['STUDENT', 'TEACHER', 'ADMIN'].includes(role) ? role : 'STUDENT';
  const passwordHash = await bcrypt.hash(String(password), 10);
  const created = await prisma.user.create({
    data: {
      login: cleanLogin,
      passwordHash,
      fullName: String(fullName).trim(),
      role: safeRole,
      badges: JSON.stringify([]),
    },
  });
  await prisma.activityLog.create({
    data: { userId: req.user!.userId, action: 'ADMIN_CREATE_USER', target: `${created.fullName} (${safeRole})` },
  });
  res.status(201).json({ id: created.id, login: created.login, fullName: created.fullName, role: created.role, isActive: created.isActive });
});

app.patch('/api/admin/users/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const { role, isActive, fullName } = req.body;
  const data: any = {};
  if (['STUDENT', 'TEACHER', 'ADMIN'].includes(role)) data.role = role;
  if (typeof isActive === 'boolean') data.isActive = isActive;
  if (typeof fullName === 'string' && fullName.trim().length >= 2) data.fullName = fullName.trim();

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

app.listen(PORT, () => {
  console.log(`QADAM Server ishga tushdi: http://localhost:${PORT}`);
});
