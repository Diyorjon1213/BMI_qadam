import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';

export async function getAdminOverview() {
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

  const avgScore = assessments.length > 0 ? Math.round(assessments.reduce((a, b) => a + b.score, 0) / assessments.length) : 0;

  return {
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
  };
}

export async function adminCreateUser(adminId, { login, password, fullName, role }) {
  const cleanLogin = login.toLowerCase();
  const exists = await prisma.user.findUnique({ where: { login: cleanLogin } });
  if (exists) {
    throw Object.assign(new Error('Bu login allaqachon mavjud'), { status: 409 });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const created = await prisma.user.create({
    data: { login: cleanLogin, passwordHash, fullName, role, badges: JSON.stringify([]) },
  });
  await prisma.activityLog.create({
    data: { userId: adminId, action: 'ADMIN_CREATE_USER', target: `${created.fullName} (${role})` },
  });
  return { id: created.id, login: created.login, fullName: created.fullName, role: created.role, isActive: created.isActive };
}

export async function adminUpdateUser(adminId, id, { role, isActive, fullName }) {
  const data = {};
  if (role) data.role = role;
  if (typeof isActive === 'boolean') data.isActive = isActive;
  if (fullName) data.fullName = fullName;

  const updated = await prisma.user.update({ where: { id }, data });
  await prisma.activityLog.create({
    data: { userId: adminId, action: 'ADMIN_UPDATE_USER', target: `${updated.fullName} (${updated.role})` },
  });
  return { id: updated.id, login: updated.login, fullName: updated.fullName, role: updated.role, isActive: updated.isActive };
}

export async function clearDemoData(adminId) {
  const [delSubs, delTests, delSurveys] = await Promise.all([
    prisma.submission.deleteMany({ where: { isDemo: true } }),
    prisma.testAttempt.deleteMany({ where: { isDemo: true } }),
    prisma.surveyResponse.deleteMany({ where: { isDemo: true } }),
  ]);
  await prisma.activityLog.create({
    data: {
      userId: adminId,
      action: 'CLEAR_DEMO_DATA',
      target: `Subs:${delSubs.count} Tests:${delTests.count} Surveys:${delSurveys.count}`,
    },
  });
  return { ok: true, deleted: { submissions: delSubs.count, tests: delTests.count, surveys: delSurveys.count } };
}
