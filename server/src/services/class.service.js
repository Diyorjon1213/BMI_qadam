import { prisma } from '../config/prisma.js';

export async function assertClassAccess(classId, userId, role) {
  if (role === 'ADMIN') return true;
  const cls = await prisma.class.findUnique({ where: { id: classId }, select: { teacherId: true } });
  if (!cls) return false;
  if (role === 'TEACHER') return cls.teacherId === userId;
  const member = await prisma.classMember.findUnique({
    where: { classId_studentId: { classId, studentId: userId } },
  });
  return Boolean(member);
}

export async function assertTeacherOwnsClass(classId, userId, role) {
  if (role === 'ADMIN') return true;
  const cls = await prisma.class.findUnique({ where: { id: classId }, select: { teacherId: true } });
  return Boolean(cls && cls.teacherId === userId);
}

export async function listAllActiveStudents() {
  return prisma.user.findMany({
    where: { role: 'STUDENT', isActive: true },
    orderBy: { fullName: 'asc' },
    select: { id: true, fullName: true, login: true, xp: true, level: true },
  });
}

export async function listClassesForUser(userId, role) {
  const where =
    role === 'ADMIN'
      ? {}
      : role === 'TEACHER'
      ? { teacherId: userId }
      : { members: { some: { studentId: userId } } };

  const classes = await prisma.class.findMany({
    where,
    include: {
      teacher: { select: { id: true, fullName: true, login: true } },
      members: { include: { student: { select: { id: true, fullName: true, login: true, xp: true, level: true } } } },
      _count: { select: { messages: true } },
    },
    orderBy: { name: 'asc' },
  });

  return classes.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    academicYr: c.academicYr,
    teacher: c.teacher,
    messagesCount: c._count.messages,
    members: c.members.map((m) => m.student),
  }));
}

export async function createClass(userId, { name, description, academicYr }) {
  const created = await prisma.class.create({
    data: { name, description, academicYr, teacherId: userId },
  });
  await prisma.activityLog.create({ data: { userId, action: 'CREATE_CLASS', target: created.name } });
  return created;
}

export async function addStudentToClass(classId, userId, role, { studentId, login }) {
  if (!(await assertTeacherOwnsClass(classId, userId, role))) {
    throw Object.assign(new Error('Faqat o‘zingiz boshqaradigan guruhga a’zo qo‘sha olasiz'), { status: 403 });
  }
  const student = studentId
    ? await prisma.user.findUnique({ where: { id: studentId } })
    : await prisma.user.findUnique({ where: { login: login.toLowerCase() } });
  if (!student) {
    throw Object.assign(new Error('O‘quvchi topilmadi'), { status: 404 });
  }
  await prisma.classMember.upsert({
    where: { classId_studentId: { classId, studentId: student.id } },
    update: {},
    create: { classId, studentId: student.id },
  });
  return { ok: true, student: { id: student.id, fullName: student.fullName, login: student.login } };
}

export async function removeStudentFromClass(classId, studentId, userId, role) {
  if (!(await assertTeacherOwnsClass(classId, userId, role))) {
    throw Object.assign(new Error('Faqat o‘zingiz boshqaradigan guruhdan a’zo chiqara olasiz'), { status: 403 });
  }
  await prisma.classMember.deleteMany({ where: { classId, studentId } });
  return { ok: true };
}

export async function listClassMessages(classId, userId, role) {
  if (!(await assertClassAccess(classId, userId, role))) {
    throw Object.assign(new Error('Siz ushbu guruh a’zosi emassiz'), { status: 403 });
  }
  return prisma.groupMessage.findMany({
    where: { classId },
    orderBy: { createdAt: 'asc' },
    take: 100,
    include: { sender: { select: { id: true, fullName: true, role: true } } },
  });
}

export async function postClassMessage(classId, userId, role, { content, isAnnouncement }) {
  if (!(await assertClassAccess(classId, userId, role))) {
    throw Object.assign(new Error('Siz ushbu guruhga xabar yoza olmaysiz'), { status: 403 });
  }
  const canAnnounce = role === 'TEACHER' || role === 'ADMIN';
  return prisma.groupMessage.create({
    data: {
      classId,
      senderId: userId,
      content,
      isAnnouncement: Boolean(canAnnounce && isAnnouncement),
    },
    include: { sender: { select: { id: true, fullName: true, role: true } } },
  });
}

export async function deleteClassMessage(classId, messageId, userId, role) {
  const msg = await prisma.groupMessage.findUnique({ where: { id: messageId } });
  if (!msg || msg.classId !== classId) {
    throw Object.assign(new Error('Xabar topilmadi'), { status: 404 });
  }
  const canDelete = msg.senderId === userId || role === 'ADMIN' || (role === 'TEACHER' && (await assertTeacherOwnsClass(classId, userId, role)));
  if (!canDelete) {
    throw Object.assign(new Error('Faqat o‘z xabaringizni o‘chira olasiz'), { status: 403 });
  }
  await prisma.groupMessage.delete({ where: { id: messageId } });
  return { ok: true };
}
