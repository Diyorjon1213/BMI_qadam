import { prisma } from '../config/prisma.js';

export function normalizeVideoEmbedUrl(raw) {
  const url = String(raw || '').trim();
  const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;
  const shortMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  return url;
}

export async function listVideoLessons() {
  return prisma.videoLesson.findMany({ orderBy: [{ isOriginal: 'desc' }, { order: 'asc' }] });
}

export async function createVideoLesson(user, payload) {
  const { lessonNo, title, topic, videoUrl, source, author, authorUrl, isOriginal } = payload;
  if (!title || !videoUrl) {
    throw Object.assign(new Error('Video nomi va havolasi majburiy'), { status: 400 });
  }
  const count = await prisma.videoLesson.count();
  const created = await prisma.videoLesson.create({
    data: {
      lessonNo: String(lessonNo || `${count + 1}-dars`).trim(),
      title: String(title).trim(),
      topic: String(topic || 'Umumiy').trim(),
      videoUrl: normalizeVideoEmbedUrl(videoUrl),
      source: String(source || (isOriginal ? 'QADAM Studio' : 'YouTube')).trim(),
      author: String(author || user.fullName).trim(),
      authorUrl: String(authorUrl || '').trim(),
      isOriginal: Boolean(isOriginal),
      order: count + 1,
    },
  });
  await prisma.activityLog.create({ data: { userId: user.userId, action: 'ADD_VIDEO', target: created.title } });
  return created;
}

export async function deleteVideoLesson(id) {
  await prisma.videoLesson.delete({ where: { id } });
  return { ok: true };
}
