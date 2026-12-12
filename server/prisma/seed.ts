import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const prisma = new PrismaClient();

async function main() {
  console.log('Ma’lumotlar bazasi to‘ldirilmoqda...');

  const adminPassRaw = process.env.ADMIN_PASSWORD?.trim() || crypto.randomBytes(12).toString('base64url');
  if (!process.env.ADMIN_PASSWORD?.trim()) {
    console.warn('OGOHLANTIRISH: ADMIN_PASSWORD env kiritilmagan! Admin uchun vaqtinchalik kuchli parol yaratildi.');
  }
  const demoPassRaw = process.env.DEMO_USER_PASSWORD?.trim() || crypto.randomBytes(10).toString('base64url');

  const adminPassHash = await bcrypt.hash(adminPassRaw, 10);
  const passHash = await bcrypt.hash(demoPassRaw, 10);

  // 1. Foydalanuvchilar
  const teacher = await prisma.user.upsert({
    where: { login: 'ustoz' },
    update: {},
    create: {
      login: 'ustoz',
      passwordHash: passHash,
      fullName: 'Dilnoza Karimova (O‘qituvchi)',
      role: 'TEACHER',
      xp: 1200,
      level: 8,
      badges: JSON.stringify(['Ustoz', 'Mentor']),
    },
  });

  await prisma.user.upsert({
    where: { login: 'admin' },
    update: { fullName: 'Diyorjon Muxiddinov', ...(process.env.ADMIN_PASSWORD?.trim() ? { passwordHash: adminPassHash } : {}) },
    create: {
      login: 'admin',
      passwordHash: adminPassHash,
      fullName: 'Diyorjon Muxiddinov',
      role: 'ADMIN',
      xp: 1500,
      level: 10,
      bio: 'QADAM Studio platformasi asoschisi va bosh administratori.',
      badges: JSON.stringify(['Platforma Asoschisi', 'Bosh Admin']),
    },
  });

  const ali = await prisma.user.upsert({
    where: { login: 'ali' },
    update: {},
    create: {
      login: 'ali',
      passwordHash: passHash,
      fullName: 'Ali Valiyev',
      role: 'STUDENT',
      xp: 240,
      level: 3,
      badges: JSON.stringify(['Birinchi Qadam', 'Sikl Ustasi']),
    },
  });

  const studentSeeds = [
    { login: 'madina', fullName: 'Madina Tursunova', xp: 390, level: 4, badges: ['Birinchi Qadam', 'Sikl Ustasi', 'Xato Ovchisi'] },
    { login: 'jasur', fullName: 'Jasur Bekmurodov', xp: 310, level: 4, badges: ['Birinchi Qadam', 'Naqsh Ustasi'] },
    { login: 'sevara', fullName: 'Sevara O‘ktamova', xp: 185, level: 2, badges: ['Birinchi Qadam'] },
    { login: 'bobur', fullName: 'Bobur Alimov', xp: 450, level: 5, badges: ['Birinchi Qadam', 'Sikl Ustasi', 'Algoritm Ustasi'] },
  ];

  const students = [ali];
  for (const s of studentSeeds) {
    const u = await prisma.user.upsert({
      where: { login: s.login },
      update: {},
      create: {
        login: s.login,
        passwordHash: passHash,
        fullName: s.fullName,
        role: 'STUDENT',
        xp: s.xp,
        level: s.level,
        badges: JSON.stringify(s.badges),
      },
    });
    students.push(u);
  }

  // 2. Sinf yaratish
  let cls = await prisma.class.findFirst({ where: { name: '6-«A» sinf (Informatika)' } });
  if (!cls) {
    cls = await prisma.class.create({
      data: {
        name: '6-«A» sinf (Informatika)',
        description: 'Scratch algoritmlash va vizual dasturlash asoslari guruhi',
        teacherId: teacher.id,
        academicYr: '2026–2027',
      },
    });
  }

  // Boshlang'ich guruh xabarlari
  const msgCount = await prisma.groupMessage.count({ where: { classId: cls.id } });
  if (msgCount === 0) {
    await prisma.groupMessage.createMany({
      data: [
        {
          classId: cls.id,
          senderId: teacher.id,
          content: 'Assalomu alaykum, bolalar! 1-modul video darsliklarini ko‘rib, birinchi topshiriqni juma kunigacha yakunlang.',
          isAnnouncement: true,
        },
        {
          classId: cls.id,
          senderId: ali.id,
          content: 'Salom ustoz! 1-topshiriqni bajardim, kvadrat chizishda sikl blokini ishlatdim.',
          isAnnouncement: false,
        },
      ],
    });
  }

  for (const st of students) {
    await prisma.classMember.upsert({
      where: { classId_studentId: { classId: cls.id, studentId: st.id } },
      update: {},
      create: { classId: cls.id, studentId: st.id },
    });
  }

  // 3. O'quv modullari, video darsliklar va topshiriqlar
  const existingModules = await prisma.module.count();
  if (existingModules === 0) {
    const mod1 = await prisma.module.create({
      data: {
        title: '1-modul. Scratch muhiti va chiziqli algoritmlar',
        description: 'Bloklar bilan tanishish, hodisa bloki va ketma-ket harakatlarni tuzish.',
        order: 1,
        icon: 'compass',
        lessons: {
          create: [
            {
              title: '1.1. Birinchi dastur: Salom va harakat',
              order: 1,
              durationMinutes: 12,
              videoUrl: 'https://www.youtube.com/embed/4P15F2UrvE0',
              videoChapters: JSON.stringify([
                { time: '0:00', label: 'Scratch interfeysi bilan tanishish' },
                { time: '2:15', label: 'Hodisalar va harakat bloklari' },
                { time: '5:30', label: 'Birinchi skriptni ishga tushirish' },
              ]),
              theory:
                'Chiziqli algoritmda buyruqlar yuqoridan pastga qarab aniq ketma-ketlikda bajariladi. Scratch muhitida har bir skript odatda «Yashil bayroq bosilganda» hodisa bloki bilan boshlanadi.',
              tasks: {
                create: [
                  {
                    title: 'Qahramonni salomlashtiring va yurgizing',
                    order: 1,
                    difficulty: 'MAJBURIY',
                    xpReward: 60,
                    statement:
                      'Yashil bayroq bosilganda sprayt avval salom aytsin, so‘ngra oldinga kamida 80 qadam yursin.',
                    steps: JSON.stringify([
                      '«Hodisalar» bo‘limidan «Yashil bayroq bosilganda» blokini qo‘ying.',
                      '«Ko‘rinish» bo‘limidan «Salom deb ayt» blokini ulang.',
                      '«Harakat» bo‘limidan «qadam yur» blokini ulab, qiymatini 80 qiling.',
                      'Yashil bayroqni bosib tekshiring va «Tekshirishga yuborish» tugmasini bosing.',
                    ]),
                    allowedBlocks: JSON.stringify([
                      'scratch_when_flag',
                      'scratch_move',
                      'scratch_turn_right',
                      'scratch_turn_left',
                      'scratch_say',
                      'scratch_say_for',
                    ]),
                    rules: JSON.stringify([
                      {
                        id: 'event',
                        label: 'Hodisa bloki ishlatilgan',
                        kind: 'requires',
                        feature: 'events',
                        weight: 30,
                        hints: [
                          'Dastur qanday boshlanishini belgilang.',
                          '«Hodisalar» bo‘limidan «Yashil bayroq bosilganda» blokini eng tepaga qo‘ying.',
                        ],
                      },
                      {
                        id: 'looks',
                        label: 'Salomlashish (Ko‘rinish) bloki bor',
                        kind: 'requires',
                        feature: 'looks',
                        weight: 35,
                        hints: [
                          'Sprayt foydalanuvchiga xabar aytishi kerak.',
                          '«Ko‘rinish» bo‘limidan «... deb ayt» blokini qo‘shing.',
                        ],
                      },
                      {
                        id: 'motion',
                        label: 'Harakat bloki qo‘llangan',
                        kind: 'requires',
                        feature: 'motion',
                        weight: 35,
                        hints: [
                          'Sprayt joyidan siljishi kerak.',
                          '«Harakat» bo‘limidan «qadam yur» blokini skript oxiriga ulang.',
                        ],
                      },
                    ]),
                  },
                ],
              },
            },
            {
              title: '1.2. Koordinatalar va burilishlar',
              order: 2,
              durationMinutes: 15,
              videoUrl: 'https://www.youtube.com/embed/aqKZmLDKSOk',
              videoChapters: JSON.stringify([
                { time: '0:00', label: 'X va Y koordinatalari nima?' },
                { time: '3:40', label: 'Burchakka burilish bloklari' },
                { time: '6:10', label: 'Ko‘pburchak yo‘nalishini tuzish' },
              ]),
              theory:
                'Sahna markazi (0, 0) nuqtada joylashgan. O‘ngga yurish X ni oshiradi, yuqoriga yurish Y ni oshiradi. Burilish bloklari sprayt yo‘nalishini graduslarda o‘zgartiradi.',
              tasks: {
                create: [
                  {
                    title: 'Burchak bo‘ylab harakatlanish',
                    order: 1,
                    difficulty: 'MAJBURIY',
                    xpReward: 70,
                    statement:
                      'Sprayt yashil bayroq bosilganda qalamni tushirib, oldinga yursin, 90 daraja burilsin va yana oldinga yurib «L» shaklini chizsin.',
                    steps: JSON.stringify([
                      '«Yashil bayroq bosilganda» blokini joylang.',
                      '«Qalam» bo‘limidan «Qalamni tushir» blokini ulang.',
                      '«qadam yur» (80), «o‘ngga buril» (90) va yana «qadam yur» (80) bloklarini ketma-ket ulang.',
                    ]),
                    allowedBlocks: JSON.stringify([
                      'scratch_when_flag',
                      'scratch_move',
                      'scratch_turn_right',
                      'scratch_turn_left',
                      'scratch_pen_down',
                      'scratch_pen_up',
                      'scratch_pen_clear',
                      'scratch_pen_color',
                    ]),
                    rules: JSON.stringify([
                      {
                        id: 'event',
                        label: 'Hodisa bloki bor',
                        kind: 'requires',
                        feature: 'events',
                        weight: 25,
                        hints: ['Skriptni «Yashil bayroq bosilganda» bloki bilan boshlang.'],
                      },
                      {
                        id: 'pen',
                        label: 'Qalam bloki qo‘llangan',
                        kind: 'requires',
                        feature: 'pen',
                        weight: 35,
                        hints: ['Chiziq qoldirish uchun «Qalam» bo‘limidan «Qalamni tushir» blokini qo‘shing.'],
                      },
                      {
                        id: 'seq',
                        label: 'Ketma-ket harakat va burilish',
                        kind: 'requires',
                        feature: 'sequence',
                        weight: 40,
                        hints: ['Kamida 2 ta harakat va 1 ta burilish blokini ketma-ket ulang.'],
                      },
                    ]),
                  },
                ],
              },
            },
          ],
        },
      },
    });

    const mod2 = await prisma.module.create({
      data: {
        title: '2-modul. Takrorlanuvchi algoritmlar (Sikllar)',
        description: 'Bir xil amallarni sikl bloklari orqali ixcham va samarali yozish.',
        order: 2,
        icon: 'repeat',
        lessons: {
          create: [
            {
              title: '2.1. Sikl yordamida kvadrat chizish',
              order: 1,
              durationMinutes: 18,
              videoUrl: 'https://www.youtube.com/embed/1bVM-lDPJCE',
              videoChapters: JSON.stringify([
                { time: '0:00', label: 'Nega sikl kerak?' },
                { time: '3:00', label: '«... marta takrorla» bloki' },
                { time: '7:20', label: 'Kvadrat va uchburchak chizish' },
              ]),
              theory:
                'Kvadratning 4 ta teng tomoni va 4 ta 90 darajali burchagi bor. 8 ta alohida blok o‘rniga «4 marta takrorla» sikl blokidan foydalanish algoritmni qisqa va tushunarli qiladi.',
              tasks: {
                create: [
                  {
                    title: 'Sikl bilan kvadrat chizing',
                    order: 1,
                    difficulty: 'MAJBURIY',
                    xpReward: 90,
                    statement:
                      '«Qalamni tushir» va «4 marta takrorla» sikl blokidan foydalanib, sahnada kvadrat shaklini chizing.',
                    steps: JSON.stringify([
                      '«Yashil bayroq bosilganda» va «Qalamni tushir» bloklarini qo‘ying.',
                      '«Boshqaruv» bo‘limidan «... marta takrorla» blokini olib, sonini 4 qiling.',
                      'Sikl ichiga «qadam yur» (90) va «o‘ngga buril» (90) bloklarini joylang.',
                    ]),
                    allowedBlocks: JSON.stringify([
                      'scratch_when_flag',
                      'scratch_repeat',
                      'scratch_move',
                      'scratch_turn_right',
                      'scratch_turn_left',
                      'scratch_pen_down',
                      'scratch_pen_clear',
                      'scratch_pen_color',
                    ]),
                    rules: JSON.stringify([
                      {
                        id: 'event',
                        label: 'Hodisa bloki bor',
                        kind: 'requires',
                        feature: 'events',
                        weight: 20,
                        hints: ['«Yashil bayroq bosilganda» blokini eng tepaga qo‘ying.'],
                      },
                      {
                        id: 'loop',
                        label: 'Sikl bloki ishlatilgan',
                        kind: 'requires',
                        feature: 'loops',
                        weight: 45,
                        hints: [
                          'Takrorlanuvchi harakatni qisqartirish uchun sikl kerak.',
                          '«Boshqaruv» bo‘limidan «... marta takrorla» blokini qo‘llang.',
                        ],
                      },
                      {
                        id: 'pen',
                        label: 'Qalam bilan chizilgan',
                        kind: 'requires',
                        feature: 'pen',
                        weight: 35,
                        hints: ['«Qalamni tushir» blokini sikldan oldin qo‘ying.'],
                      },
                    ]),
                  },
                ],
              },
            },
          ],
        },
      },
    });

    const mod3 = await prisma.module.create({
      data: {
        title: '3-modul. Tarmoqlanuvchi algoritmlar va O‘zgaruvchilar',
        description: 'Shart tekshirish («agar ... bo‘lsa») va ma’lumotlarni o‘zgaruvchilarda saqlash.',
        order: 3,
        icon: 'git-branch',
        lessons: {
          create: [
            {
              title: '3.1. Ball hisoblagich va shart tekshirish',
              order: 1,
              durationMinutes: 20,
              videoUrl: 'https://www.youtube.com/embed/_4G9smNVcDw',
              videoChapters: JSON.stringify([
                { time: '0:00', label: 'O‘zgaruvchi nima?' },
                { time: '4:15', label: '«Agar ... bo‘lsa» shart bloki' },
                { time: '9:00', label: 'G‘oliblik shartini tekshirish' },
              ]),
              theory:
                'O‘zgaruvchi — dastur davomida o‘zgarib turuvchi qiymatni (masalan, o‘yin ballini) saqlaydigan quti. Shart bloki esa o‘zgaruvchi qiymatini tekshirib, mos harakatni bajaradi.',
              tasks: {
                create: [
                  {
                    title: 'Ball hisoblagich va g‘olib xabari',
                    order: 1,
                    difficulty: 'IJODIY',
                    xpReward: 120,
                    statement:
                      '«ball» o‘zgaruvchisini 0 ga o‘rnating, siklda uni 3 marta oshiring va «agar» shart bloki yordamida ball 2 dan katta bo‘lsa «G‘alaba!» deb ayting.',
                    steps: JSON.stringify([
                      '«O‘zgaruvchilar» bo‘limidan «ball ni 0 ga o‘rnat» blokini qo‘ying.',
                      'Sikl ichida «ball ni 1 ga o‘zgartir» blokini ishlating.',
                      '«Boshqaruv» bo‘limidan «agar ... bo‘lsa» blokini qo‘shing va ichida «G‘alaba!» deb ayting.',
                    ]),
                    allowedBlocks: JSON.stringify([]), // barcha bloklar ochiq
                    rules: JSON.stringify([
                      {
                        id: 'vars',
                        label: 'O‘zgaruvchi ishlatilgan',
                        kind: 'requires',
                        feature: 'variables',
                        weight: 35,
                        hints: ['«O‘zgaruvchilar» kategoriyasidan «qiymatni o‘rnat» va «o‘zgartir» bloklarini qo‘shing.'],
                      },
                      {
                        id: 'cond',
                        label: 'Shart bloki («agar») qo‘llangan',
                        kind: 'requires',
                        feature: 'conditionals',
                        weight: 35,
                        hints: ['«Boshqaruv» bo‘limidan «agar ... bo‘lsa» blokidan foydalaning.'],
                      },
                      {
                        id: 'loop',
                        label: 'Sikl qo‘llangan',
                        kind: 'requires',
                        feature: 'loops',
                        weight: 30,
                        hints: ['Ballni ketma-ket oshirish uchun «... marta takrorla» blokini qo‘shing.'],
                      },
                    ]),
                  },
                ],
              },
            },
          ],
        },
      },
    });

    // O'qituvchi panelida darhol tahlil ko'rinishi uchun bir nechta demo topshirishlar yaratamiz
    const allTasks = await prisma.task.findMany({ orderBy: { order: 'asc' } });
    if (allTasks.length > 0) {
      await prisma.assignment.create({
        data: {
          classId: cls.id,
          taskId: allTasks[0].id,
          dueDate: new Date(Date.now() + 7 * 86400000),
        },
      });

      const demoScores = [
        { student: students[1], task: allTasks[0], score: 100 },
        { student: students[2], task: allTasks[0], score: 85 },
        { student: students[3], task: allTasks[0], score: 65 },
        { student: students[4], task: allTasks[0], score: 100 },
        { student: students[0], task: allTasks[0], score: 90 },
      ];

      for (const item of demoScores) {
        const sub = await prisma.submission.create({
          data: {
            taskId: item.task.id,
            studentId: item.student.id,
            workspace: JSON.stringify({ blocks: { blocks: [] } }),
            pseudocode: 'Yashil bayroq bosilganda:\n  "Salom!" deb ayt\n  80 qadam yur',
            status: 'DONE',
            attempt: 1,
          },
        });
        await prisma.assessment.create({
          data: {
            submissionId: sub.id,
            score: item.score,
            profile: JSON.stringify({
              blockCount: 4,
              sequence: true,
              loops: item.score >= 90,
              conditionals: false,
              nested: false,
              variables: false,
              events: ['scratch_when_flag'],
              motion: true,
              looks: true,
              pen: false,
            }),
            feedback: JSON.stringify({
              praise: ['Ajoyib! Asosiy mezonlar bajarildi.'],
              hints: item.score < 100 ? ['Sikl yoki qo‘shimcha harakat blokini sinab ko‘ring.'] : [],
              passedRules: ['Hodisa bloki', 'Harakat bloki'],
              failedRules: [],
              ctScore: Math.round(item.score * 0.85),
            }),
          },
        });
      }
    }

    console.log(`Modullar yaratildi: ${mod1.title}, ${mod2.title}, ${mod3.title}`);
  }

  console.log('Seed muvaffaqiyatli yakunlandi!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
