import { prisma } from '../config/prisma.js';

export async function completeGame(userId, { gameId, levelName, xpReward = 40 }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw Object.assign(new Error('Foydalanuvchi topilmadi'), { status: 404 });
  }

  const newXp = user.xp + Number(xpReward);
  const newLevel = Math.max(1, Math.floor(newXp / 100) + 1);
  const badges = JSON.parse(user.badges || '[]');
  const badgeMap = {
    maze: 'Xazina Ovchisi',
    debug: 'Xato Ovchisi',
    draw: 'Naqsh Ustasi',
    cond: 'Mantiq Ustasi',
    counter: 'Hisob Ustasi',
  };
  if (badgeMap[gameId] && !badges.includes(badgeMap[gameId])) {
    badges.push(badgeMap[gameId]);
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { xp: newXp, level: newLevel, badges: JSON.stringify(badges) },
  });
  await prisma.activityLog.create({ data: { userId, action: 'GAME_COMPLETE', target: `${gameId}:${levelName}` } });
  return { xp: updated.xp, level: updated.level, badges };
}

export async function listUserProjects(authorId) {
  return prisma.project.findMany({ where: { authorId }, orderBy: { updatedAt: 'desc' } });
}

export async function saveUserProject(authorId, { id, title, workspace }) {
  if (id) {
    const existing = await prisma.project.findFirst({ where: { id, authorId } });
    if (existing) {
      return prisma.project.update({
        where: { id },
        data: { title: title || existing.title, workspace: JSON.stringify(workspace || {}) },
      });
    }
  }
  return prisma.project.create({
    data: { authorId, title: String(title || 'Mening Scratch loyiham'), workspace: JSON.stringify(workspace || {}) },
  });
}

export async function getLeaderboard() {
  const topStudents = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    orderBy: { xp: 'desc' },
    take: 15,
    select: { id: true, fullName: true, login: true, xp: true, level: true, badges: true },
  });
  return topStudents.map((s) => ({ ...s, badges: JSON.parse(s.badges || '[]') }));
}
