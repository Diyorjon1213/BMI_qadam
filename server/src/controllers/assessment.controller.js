import * as assessmentService from '../services/assessment.service.js';

export async function listQuestions(req, res) {
  const isStaff = req.user.role === 'TEACHER' || req.user.role === 'ADMIN';
  const data = await assessmentService.getQuestions(req.query.type, req.query.topic, isStaff);
  return res.json(data);
}

export async function listTopics(_req, res) {
  const data = await assessmentService.listTestTopics();
  return res.json(data);
}

export async function addQuestion(req, res) {
  try {
    const created = await assessmentService.createQuestion(req.body || {});
    return res.status(201).json(created);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function submitTest(req, res) {
  try {
    const data = await assessmentService.submitTestAttempt(req.user.userId, req.body || {});
    return res.status(201).json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function mySummary(req, res) {
  const data = await assessmentService.getMyAssessmentSummary(req.user.userId);
  return res.json(data);
}

export async function submitSurvey(req, res) {
  const saved = await assessmentService.saveLikertSurvey(req.user.userId, req.body || {});
  return res.status(201).json(saved);
}

export async function effectiveness(req, res) {
  const includeDemo = req.query.includeDemo === 'true';
  const data = await assessmentService.getEffectivenessAnalytics(includeDemo);
  return res.json(data);
}

export async function exportCsv(req, res) {
  const anonymous = req.query.anonymous === 'true';
  const includeDemo = req.query.includeDemo === 'true';
  const csv = await assessmentService.generateEffectivenessCsv(anonymous, includeDemo);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="qadam_natijalar_${anonymous ? 'anonim' : 'toliq'}.csv"`);
  return res.send(csv);
}
