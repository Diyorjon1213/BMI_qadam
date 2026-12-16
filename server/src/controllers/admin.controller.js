import * as adminService from '../services/admin.service.js';
import { adminCreateUserSchema, adminUpdateUserSchema } from '../validators/schemas.js';

export async function overview(_req, res) {
  const data = await adminService.getAdminOverview();
  return res.json(data);
}

export async function createUser(req, res) {
  const parsed = adminCreateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Foydalanuvchi ma’lumotlari noto‘g‘ri' });
  }
  try {
    const created = await adminService.adminCreateUser(req.user.userId, parsed.data);
    return res.status(201).json(created);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function updateUser(req, res) {
  const parsed = adminUpdateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri' });
  }
  try {
    const updated = await adminService.adminUpdateUser(req.user.userId, String(req.params.id), parsed.data);
    return res.json(updated);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function clearDemo(req, res) {
  const data = await adminService.clearDemoData(req.user.userId);
  return res.json(data);
}
