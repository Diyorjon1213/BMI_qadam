import { prisma } from '../config/prisma.js';

export async function getQuestions(testType, isStaff) {
  const type = testType === 'POST' ? 'POST' : 'PRE';
  const qs = await prisma.testQuestion.findMany({ where: { testType: type }, orderBy: { order: 'asc' } });
  return qs.map((q) => ({
    id: q.id,
    testType: q.testType,
    topic: q.topic,
    question: q.question,
    options: JSON.parse(q.options || '[]'),
    ...(isStaff ? { correctIndex: q.correctIndex } : {}),
  }));
}

export async function createQuestion({ testType, topic, question, options, correctIndex }) {
  if (!question || !Array.isArray(options) || options.length < 2) {
    throw Object.assign(new Error('Savol va kamida 2 ta javob varianti kiriting'), { status: 400 });
  }
  const type = testType === 'POST' ? 'POST' : 'PRE';
  const count = await prisma.testQuestion.count({ where: { testType: type } });
  return prisma.testQuestion.create({
    data: {
      testType: type,
      topic: String(topic || 'Algoritmlash').trim(),
      question: String(question).trim(),
      options: JSON.stringify(options.map((o) => String(o).trim())),
      correctIndex: Math.max(0, Math.min(options.length - 1, Number(correctIndex) || 0)),
      order: count + 1,
    },
  });
}

export async function submitTestAttempt(userId, { testType, answers }) {
  const type = testType === 'POST' ? 'POST' : 'PRE';
  const ansArr = Array.isArray(answers) ? answers.map(Number) : [];
  const qs = await prisma.testQuestion.findMany({ where: { testType: type }, orderBy: { order: 'asc' } });
  if (qs.length === 0) {
    throw Object.assign(new Error('Test savollari topilmadi'), { status: 400 });
  }

  let correctCnt = 0;
  qs.forEach((q, idx) => {
    if (ansArr[idx] === q.correctIndex) correctCnt += 1;
  });
  const score = Math.round((correctCnt / qs.length) * 100);

  const attempt = await prisma.testAttempt.create({
    data: {
      userId,
      testType: type,
      score,
      correctCnt,
      totalCnt: qs.length,
      answers: JSON.stringify(ansArr),
      isDemo: false,
    },
  });
  await prisma.activityLog.create({
    data: { userId, action: `TEST_${type}`, target: `${score}% (${correctCnt}/${qs.length})` },
  });
  return attempt;
}

export async function getMyAssessmentSummary(userId) {
  const [attempts, survey] = await Promise.all([
    prisma.testAttempt.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    prisma.surveyResponse.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }),
  ]);
  return {
    pre: attempts.find((a) => a.testType === 'PRE') || null,
    post: attempts.find((a) => a.testType === 'POST') || null,
    survey,
  };
}

export async function saveLikertSurvey(userId, { interest, clarity, usability, comment }) {
  const i = Math.max(1, Math.min(5, Number(interest) || 5));
  const c = Math.max(1, Math.min(5, Number(clarity) || 5));
  const u = Math.max(1, Math.min(5, Number(usability) || 5));
  const text = String(comment || '').trim().slice(0, 500);

  const saved = await prisma.surveyResponse.create({
    data: { userId, interest: i, clarity: c, usability: u, comment: text, isDemo: false },
  });
  await prisma.activityLog.create({
    data: { userId, action: 'LIKERT_SURVEY', target: `Qiziqish:${i} Tushunarli:${c} Qulay:${u}` },
  });
  return saved;
}

export async function getEffectivenessAnalytics(includeDemo) {
  const demoFilter = includeDemo ? {} : { isDemo: false };
  const [students, attempts, surveys, submissions] = await Promise.all([
    prisma.user.findMany({
      where: { role: 'STUDENT', ...(includeDemo ? {} : { isDemo: false }) },
      select: { id: true, fullName: true, login: true, xp: true, level: true, isDemo: true },
    }),
    prisma.testAttempt.findMany({ where: demoFilter, orderBy: { createdAt: 'desc' } }),
    prisma.surveyResponse.findMany({ where: demoFilter }),
    prisma.submission.findMany({ where: demoFilter, include: { assessment: true, task: true } }),
  ]);

  const studentRows = students.map((st, idx) => {
    const pre = attempts.find((a) => a.userId === st.id && a.testType === 'PRE');
    const post = attempts.find((a) => a.userId === st.id && a.testType === 'POST');
    const stSubs = submissions.filter((s) => s.studentId === st.id);
    const taskAvg = stSubs.length > 0 ? Math.round(stSubs.reduce((sum, s) => sum + (s.assessment?.score ?? 0), 0) / stSubs.length) : 0;
    return {
      anonId: `STD-${String(idx + 1).padStart(3, '0')}`,
      id: st.id,
      fullName: st.fullName,
      preScore: pre?.score ?? null,
      postScore: post?.score ?? null,
      delta: pre && post ? post.score - pre.score : null,
      taskAvg,
      submissionsCount: stSubs.length,
    };
  });

  const preScores = studentRows.map((r) => r.preScore).filter((x) => x !== null);
  const postScores = studentRows.map((r) => r.postScore).filter((x) => x !== null);
  const preAvg = preScores.length > 0 ? Math.round(preScores.reduce((a, b) => a + b, 0) / preScores.length) : 0;
  const postAvg = postScores.length > 0 ? Math.round(postScores.reduce((a, b) => a + b, 0) / postScores.length) : 0;
  const growthPct = preAvg > 0 ? Math.round(((postAvg - preAvg) / preAvg) * 100) : postAvg - preAvg;

  const avgLikert = (field) =>
    surveys.length > 0 ? Number((surveys.reduce((s, r) => s + r[field], 0) / surveys.length).toFixed(2)) : 0;

  const taskStatsMap = new Map();
  for (const s of submissions) {
    const entry = taskStatsMap.get(s.taskId) || { title: s.task.title, scores: [], attempts: 0 };
    entry.scores.push(s.assessment?.score ?? 0);
    entry.attempts += 1;
    taskStatsMap.set(s.taskId, entry);
  }
  const hardestTasks = Array.from(taskStatsMap.values())
    .map((t) => ({ title: t.title, attempts: t.attempts, avgScore: Math.round(t.scores.reduce((a, b) => a + b, 0) / t.scores.length) }))
    .sort((a, b) => a.avgScore - b.avgScore)
    .slice(0, 5);

  return {
    summary: {
      preAvg,
      postAvg,
      growthPct,
      preCount: preScores.length,
      postCount: postScores.length,
      surveyCount: surveys.length,
      likert: { interest: avgLikert('interest'), clarity: avgLikert('clarity'), usability: avgLikert('usability') },
    },
    students: studentRows,
    hardestTasks,
  };
}

export async function generateEffectivenessCsv(anonymous, includeDemo) {
  const demoFilter = includeDemo ? {} : { isDemo: false };
  const [students, attempts, surveys] = await Promise.all([
    prisma.user.findMany({ where: { role: 'STUDENT', ...(includeDemo ? {} : { isDemo: false }) }, orderBy: { fullName: 'asc' } }),
    prisma.testAttempt.findMany({ where: demoFilter, orderBy: { createdAt: 'desc' } }),
    prisma.surveyResponse.findMany({ where: demoFilter, orderBy: { createdAt: 'desc' } }),
  ]);

  const header = [
    anonymous ? 'Oquvchi_ID' : 'F_I_Sh',
    'Pre_Test_Ball',
    'Post_Test_Ball',
    'Osish_Farqi',
    'Likert_Qiziqish',
    'Likert_Tushunarlilik',
    'Likert_Qulaylik',
    'XP',
  ];

  const rows = students.map((st, idx) => {
    const pre = attempts.find((a) => a.userId === st.id && a.testType === 'PRE');
    const post = attempts.find((a) => a.userId === st.id && a.testType === 'POST');
    const srv = surveys.find((s) => s.userId === st.id);
    const nameOrId = anonymous ? `STD-${String(idx + 1).padStart(3, '0')}` : `"${st.fullName.replace(/"/g, '""')}"`;
    const delta = pre && post ? post.score - pre.score : '';
    return [nameOrId, pre?.score ?? '', post?.score ?? '', delta, srv?.interest ?? '', srv?.clarity ?? '', srv?.usability ?? '', st.xp].join(',');
  });

  return '\uFEFF' + [header.join(','), ...rows].join('\r\n');
}
