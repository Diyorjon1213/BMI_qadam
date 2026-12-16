import * as authService from '../services/auth.service.js';
import { loginSchema, registerSchema } from '../validators/schemas.js';

export async function login(req, res) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Login va parolni tekshiring' });
  }
  try {
    const data = await authService.loginUser(parsed.data);
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Server xatoligi' });
  }
}

export async function demo(req, res) {
  try {
    const data = await authService.demoLogin(req.body?.role);
    return res.json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

export async function register(req, res) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlarni to‘g‘ri kiriting' });
  }
  try {
    const data = await authService.registerUser(parsed.data);
    return res.status(201).json(data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Ro‘yxatdan o‘tishda xatolik' });
  }
}

export async function me(req, res) {
  try {
    const user = await authService.getCurrentUser(req.user.userId);
    return res.json(user);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}
