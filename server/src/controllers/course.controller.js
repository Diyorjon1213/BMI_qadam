import * as courseService from '../services/course.service.js';
import { submitTaskSchema } from '../validators/schemas.js';

export async function getModules(req, res) {
  const data = await courseService.listModulesForUser(req.user.userId);
  return res.json(data);
}

export async function completeVideo(req, res) {
  const data = await courseService.markLessonVideoComplete(req.user.userId, String(req.params.lessonId));
  return res.json(data);
}

export async function patchLessonVideo(req, res) {
  const data = await courseService.updateLessonVideoUrl(String(req.params.lessonId), req.body?.videoUrl);
  return res.json(data);
}

export async function submitTask(req, res) {
  const parsed = submitTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Topshiriq ma’lumotlari noto‘g‘ri' });
  }
  try {
    const data = await courseService.submitTaskSolution(req.user.userId, String(req.params.taskId), parsed.data);
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Baholashda xatolik' });
  }
}
