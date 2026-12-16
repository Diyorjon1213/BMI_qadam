import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { signToken } from '../middlewares/auth.middleware.js';

function formatUser(user) {
  return {
    id: user.id,
    login: user.login,
    fullName: user.fullName,
    role: user.role,
    xp: user.xp,
    level: user.level,
    badges: JSON.parse(user.badges || '[]'),
  };
}

export async function loginUser({ login, password }) {
  const user = await prisma.user.findUnique({ where: { login: login.toLowerCase() } });
  if (!user || !user.isActive) {
    throw Object.assign(new Error('Login yoki parol noto‘g‘ri'), { status: 401 });
  }
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw Object.assign(new Error('Login yoki parol noto‘g‘ri'), { status: 401 });
  }
  await prisma.activityLog.create({ data: { userId: user.id, action: 'LOGIN', target: user.role } });
  const token = signToken({ userId: user.id, role: user.role, fullName: user.fullName });
  return { token, user: formatUser(user) };
}

export async function demoLogin(roleChoice) {
  if (!env.ENABLE_DEMO_LOGIN) {
    throw Object.assign(new Error('Demo kirish ushbu muhitda o‘chirilgan'), { status: 403 });
  }
  const targetLogin = roleChoice === 'TEACHER' ? 'ustoz' : 'ali';
  const user = await prisma.user.findUnique({ where: { login: targetLogin } });
  if (!user || !user.isActive) {
    throw Object.assign(new Error('Demo hisob topilmadi'), { status: 404 });
  }
  const token = signToken({ userId: user.id, role: user.role, fullName: user.fullName });
  return { token, user: formatUser(user) };
}

export async function registerUser({ login, password, fullName }) {
  const cleanLogin = login.toLowerCase();
  const exists = await prisma.user.findUnique({ where: { login: cleanLogin } });
  if (exists) {
    throw Object.assign(new Error('Bu login allaqachon band'), { status: 409 });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      login: cleanLogin,
      passwordHash,
      fullName,
      role: 'STUDENT',
      xp: 50,
      level: 1,
      badges: JSON.stringify(['Yangi A’zo']),
    },
  });
  const token = signToken({ userId: user.id, role: user.role, fullName: user.fullName });
  return { token, user: formatUser(user) };
}

export async function getCurrentUser(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw Object.assign(new Error('Foydalanuvchi topilmadi'), { status: 404 });
  }
  return formatUser(user);
}
