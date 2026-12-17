import * as classService from '../services/class.service.js';
import { addMemberSchema, createClassSchema, groupMessageSchema } from '../validators/schemas.js';

export async function getAllStudents(_req, res) {
  const data = await classService.listAllActiveStudents();
  return res.json(data);
}

export async function getClasses(req, res) {
  const data = await classService.listClassesForUser(req.user.userId, req.user.role);
  return res.json(data);
}

export async function createClass(req, res) {
  const parsed = createClassSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Guruh nomi noto‘g‘ri' });
  }
  const created = await classService.createClass(req.user.userId, parsed.data);
  return res.status(201).json(created);
}

export async function addMember(req, res) {
  const parsed = addMemberSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'O‘quvchi ma’lumoti noto‘g‘ri' });
  }
  try {
    const data = await classService.addStudentToClass(String(req.params.classId), req.user.userId, req.user.role, parsed.data);
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function removeMember(req, res) {
  try {
    const data = await classService.removeStudentFromClass(
      String(req.params.classId),
      String(req.params.studentId),
      req.user.userId,
      req.user.role
    );
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function getMessages(req, res) {
  try {
    const data = await classService.listClassMessages(String(req.params.classId), req.user.userId, req.user.role);
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function postMessage(req, res) {
  const parsed = groupMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Xabar matni noto‘g‘ri' });
  }
  try {
    const data = await classService.postClassMessage(String(req.params.classId), req.user.userId, req.user.role, parsed.data);
    return res.status(201).json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function deleteMessage(req, res) {
  try {
    const data = await classService.deleteClassMessage(
      String(req.params.classId),
      String(req.params.messageId),
      req.user.userId,
      req.user.role
    );
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}
