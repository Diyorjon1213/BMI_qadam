import { prisma } from '../config/prisma.js';
import { evaluateSubmission } from './evaluator.service.js';

export async function listModulesForUser(userId) {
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
          videoProgress: { where: { userId } },
        },
      },
    },
  });

  return modules.map((m) => ({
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
}

export async function markLessonVideoComplete(userId, lessonId) {
  await prisma.videoProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    update: { completed: true },
    create: { userId, lessonId, completed: true, watchedSecs: 180 },
  });
  const user = await prisma.user.update({ where: { id: userId }, data: { xp: { increment: 20 } } });
  await prisma.activityLog.create({ data: { userId, action: 'VIDEO_COMPLETE', target: lessonId } });
  return { ok: true, xp: user.xp };
}

export async function updateLessonVideoUrl(lessonId, videoUrl) {
  return prisma.lesson.update({ where: { id: lessonId }, data: { videoUrl: String(videoUrl || '') } });
}

export async function submitTaskSolution(userId, taskId, { workspace, pseudocode, behavior }) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) {
    throw Object.assign(new Error('Topshiriq topilmadi'), { status: 404 });
  }

  const prevCount = await prisma.submission.count({ where: { taskId, studentId: userId } });
  const attempt = prevCount + 1;
  const rules = JSON.parse(task.rules || '[]');
  const result = evaluateSubmission(workspace, rules, attempt, behavior);

  const submission = await prisma.submission.create({
    data: {
      taskId,
      studentId: userId,
      workspace: JSON.stringify(workspace || {}),
      pseudocode,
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

  let xpEarned = 0;
  let updatedUser = await prisma.user.findUnique({ where: { id: userId } });
  if (result.score >= 70 && updatedUser) {
    xpEarned = Math.round((task.xpReward * result.score) / 100);
    const newXp = updatedUser.xp + xpEarned;
    const newLevel = Math.max(1, Math.floor(newXp / 100) + 1);
    const badges = JSON.parse(updatedUser.badges || '[]');
    if (result.score === 100 && !badges.includes('Mukammal Yechim')) badges.push('Mukammal Yechim');
    if (result.profile.loops && !badges.includes('Sikl Ustasi')) badges.push('Sikl Ustasi');

    updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { xp: newXp, level: newLevel, badges: JSON.stringify(badges) },
    });
  }

  await prisma.activityLog.create({
    data: { userId, action: 'SUBMIT_TASK', target: `${task.title} (${result.score}%)` },
  });

  return {
    submissionId: submission.id,
    attempt,
    score: result.score,
    profile: result.profile,
    feedback: result.feedback,
    xpEarned,
    userXp: updatedUser?.xp ?? 0,
    userLevel: updatedUser?.level ?? 1,
  };
}
