import * as teacherService from '../services/teacher.service.js';
import { gradeUpdateSchema } from '../validators/schemas.js';

export async function dashboard(req, res) {
  const data = await teacherService.getTeacherDashboard(req.user.userId, req.user.role);
  return res.json(data);
}

export async function updateGrade(req, res) {
  const parsed = gradeUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Baho noto‘g‘ri' });
  }
  try {
    const updated = await teacherService.updateAssessmentGrade(String(req.params.id), req.user, parsed.data);
    return res.json(updated);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}
