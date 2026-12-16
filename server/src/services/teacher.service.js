import { prisma } from '../config/prisma.js';

export async function getTeacherDashboard(userId, role) {
  const isAdmin = role === 'ADMIN';
  const classes = await prisma.class.findMany({
    where: isAdmin ? {} : { teacherId: userId },
    include: {
      members: {
        include: {
          student: {
            include: {
              submissions: { include: { assessment: true, task: true }, orderBy: { createdAt: 'desc' } },
            },
          },
        },
      },
      assignments: { include: { task: true } },
    },
  });

  const allowedStudentIds = Array.from(new Set(classes.flatMap((c) => c.members.map((m) => m.studentId))));

  const [recentSubmissions, totalStudents, totalSubmissions, assessments] = await Promise.all([
    prisma.submission.findMany({
      where: isAdmin ? {} : { studentId: { in: allowedStudentIds } },
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        student: { select: { id: true, fullName: true, login: true } },
        task: { select: { id: true, title: true } },
        assessment: true,
      },
    }),
    isAdmin ? prisma.user.count({ where: { role: 'STUDENT' } }) : Promise.resolve(allowedStudentIds.length),
    isAdmin
      ? prisma.submission.count()
      : prisma.submission.count({ where: { studentId: { in: allowedStudentIds } } }),
    prisma.assessment.findMany({
      where: isAdmin ? {} : { submission: { studentId: { in: allowedStudentIds } } },
    }),
  ]);

  const avgScore = assessments.length > 0 ? Math.round(assessments.reduce((s, a) => s + a.score, 0) / assessments.length) : 0;

  return {
    stats: { totalStudents, totalSubmissions, avgScore, activeClasses: classes.length },
    classes: classes.map((c) => ({
      id: c.id,
      name: c.name,
      academicYr: c.academicYr,
      studentCount: c.members.length,
      students: c.members.map((m) => {
        const scores = m.student.submissions.map((s) => s.assessment?.score ?? 0);
        const avg = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
        return {
          id: m.student.id,
          fullName: m.student.fullName,
          login: m.student.login,
          xp: m.student.xp,
          level: m.student.level,
          submissionsCount: m.student.submissions.length,
          avgScore: avg,
        };
      }),
    })),
    recentSubmissions: recentSubmissions.map((s) => ({
      id: s.id,
      studentName: s.student.fullName,
      taskTitle: s.task.title,
      attempt: s.attempt,
      createdAt: s.createdAt,
      pseudocode: s.pseudocode,
      score: s.assessment?.score ?? 0,
      teacherNote: s.assessment?.teacherNote ?? '',
      assessmentId: s.assessment?.id ?? null,
    })),
  };
}

export async function updateAssessmentGrade(assessmentId, user, { score, teacherNote }) {
  if (user.role !== 'ADMIN') {
    const assessment = await prisma.assessment.findUnique({ where: { id: assessmentId }, include: { submission: true } });
    if (!assessment) {
      throw Object.assign(new Error('Baholash yozuvi topilmadi'), { status: 404 });
    }
    const owns = await prisma.classMember.findFirst({
      where: { studentId: assessment.submission.studentId, class: { teacherId: user.userId } },
    });
    if (!owns) {
      throw Object.assign(new Error('Faqat o‘z guruhingiz o‘quvchilarini baholay olasiz'), { status: 403 });
    }
  }

  return prisma.assessment.update({
    where: { id: assessmentId },
    data: { score, teacherNote, reviewedBy: user.fullName },
  });
}
