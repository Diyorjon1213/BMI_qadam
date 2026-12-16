import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';

export async function getUserProfile(userId) {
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
    throw Object.assign(new Error('Foydalanuvchi topilmadi'), { status: 404 });
  }

  const scores = user.submissions.map((s) => s.assessment?.score).filter((x) => typeof x === 'number');
  const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  return {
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
  };
}

export async function updateUserProfile(userId, { fullName, bio, newPassword }) {
  const data = {};
  if (fullName) data.fullName = fullName;
  if (typeof bio === 'string') data.bio = bio;
  if (newPassword) data.passwordHash = await bcrypt.hash(newPassword, 10);

  const updated = await prisma.user.update({ where: { id: userId }, data });
  await prisma.activityLog.create({ data: { userId, action: 'UPDATE_PROFILE', target: updated.fullName } });

  return {
    id: updated.id,
    login: updated.login,
    fullName: updated.fullName,
    role: updated.role,
    xp: updated.xp,
    level: updated.level,
    bio: updated.bio,
    badges: JSON.parse(updated.badges || '[]'),
  };
}
