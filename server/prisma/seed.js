import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const prisma = new PrismaClient();
const TARGET_GRADE = process.env.TARGET_GRADE?.trim() || '5–6-sinf';

async function main() {
  console.log(`Ma’lumotlar bazasi to‘ldirilmoqda (${TARGET_GRADE})...`);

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
      fullName: 'Dilnoza Karimova',
      role: 'TEACHER',
      xp: 1200,
      level: 8,
      isDemo: true,
      bio: `${TARGET_GRADE} informatika fani o‘qituvchisi`,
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
      isDemo: false,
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
      isDemo: true,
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
        isDemo: true,
        badges: JSON.stringify(s.badges),
      },
    });
    students.push(u);
  }

  // 2. Sinf yaratish
  let cls = await prisma.class.findFirst({ where: { grade: TARGET_GRADE } });
  if (!cls) {
    cls = await prisma.class.create({
      data: {
        name: `${TARGET_GRADE} (Informatika — A guruh)`,
        description: `${TARGET_GRADE} o‘quvchilari uchun Scratch algoritmlash va vizual dasturlash guruhi`,
        grade: TARGET_GRADE,
        teacherId: teacher.id,
        academicYr: '2026–2027',
        isDemo: true,
      },
    });
  }

  for (const st of students) {
    await prisma.classMember.upsert({
      where: { classId_studentId: { classId: cls.id, studentId: st.id } },
      update: {},
      create: { classId: cls.id, studentId: st.id },
    });
  }

  const msgCount = await prisma.groupMessage.count({ where: { classId: cls.id } });
  if (msgCount === 0) {
    await prisma.groupMessage.createMany({
      data: [
        {
          classId: cls.id,
          senderId: teacher.id,
          content: `Assalomu alaykum, ${TARGET_GRADE} o‘quvchilari! Avval Kirish testini (Pre-test) ishlang, so‘ngra 1-modul topshiriqlariga o‘ting.`,
          isAnnouncement: true,
        },
        {
          classId: cls.id,
          senderId: ali.id,
          content: 'Salom ustoz! 1-modul topshiriqlarini bajardim, endi sikllarni boshlayapman.',
          isAnnouncement: false,
        },
      ],
    });
  }

  // 3. Video darslar bazasi (Mualliflik va manba ko'rsatilgan holda)
  const videoCount = await prisma.videoLesson.count();
  if (videoCount === 0) {
    const PLAYLIST_URL = 'https://youtube.com/playlist?list=PLDBFjb87zfuH5PHgrri7VQIJ0CWZ0aIa8';
    await prisma.videoLesson.createMany({
      data: [
        { order: 1, lessonNo: '1-dars', title: 'Scratch dasturi bilan tanishish (Kirish)', topic: 'Boshlang‘ich', videoUrl: 'https://www.youtube.com/embed/4P15F2UrvE0', source: 'YouTube', author: 'IQROKIDS CODE', authorUrl: PLAYLIST_URL, isOriginal: false },
        { order: 2, lessonNo: '2-dars', title: 'Scratch dasturi interfeysi bilan tanishish', topic: 'Interfeys', videoUrl: 'https://www.youtube.com/embed/aqKZmLDKSOk', source: 'YouTube', author: 'IQROKIDS CODE', authorUrl: PLAYLIST_URL, isOriginal: false },
        { order: 3, lessonNo: '3-dars', title: 'Scratch dasturida ajoyib o‘yin yasaymiz', topic: 'Amaliy o‘yin', videoUrl: 'https://www.youtube.com/embed/zAcwouPol9c', source: 'YouTube', author: 'IQROKIDS CODE', authorUrl: PLAYLIST_URL, isOriginal: false },
        { order: 4, lessonNo: '4-dars', title: 'Ko‘rinishlar bo‘limi va yangi o‘yin', topic: 'Ko‘rinish', videoUrl: 'https://www.youtube.com/embed/1bVM-lDPJCE', source: 'YouTube', author: 'IQROKIDS CODE', authorUrl: PLAYLIST_URL, isOriginal: false },
        { order: 5, lessonNo: '5-dars (1-qism)', title: 'Ko‘rinishlar bo‘limining davomi va dastur kodi', topic: 'Ko‘rinish', videoUrl: 'https://www.youtube.com/embed/Sw3TFJf5KnY', source: 'YouTube', author: 'IQROKIDS CODE', authorUrl: PLAYLIST_URL, isOriginal: false },
        { order: 6, lessonNo: '5-dars (2-qism)', title: 'Ko‘rinishlar bo‘limi va dastur kodi davomi', topic: 'Amaliyot', videoUrl: 'https://www.youtube.com/embed/K-RmK4SMPvw', source: 'YouTube', author: 'IQROKIDS CODE', authorUrl: PLAYLIST_URL, isOriginal: false },
        { order: 7, lessonNo: '6-dars', title: 'Ovoz bo‘limidan foydalanish va amalda qo‘llash', topic: 'Tovush', videoUrl: 'https://www.youtube.com/embed/hUUt5GQDcEo', source: 'YouTube', author: 'IQROKIDS CODE', authorUrl: PLAYLIST_URL, isOriginal: false },
        { order: 8, lessonNo: '7-dars', title: 'Hodisalar bo‘limi bilan tanishish', topic: 'Hodisalar', videoUrl: 'https://www.youtube.com/embed/_4G9smNVcDw', source: 'YouTube', author: 'IQROKIDS CODE', authorUrl: PLAYLIST_URL, isOriginal: false },
        { order: 9, lessonNo: '8-dars (1-qism)', title: 'Koinot jangi o‘yini va yangi tugmacha', topic: 'Loyiha', videoUrl: 'https://www.youtube.com/embed/Ic3wZcnm0bo', source: 'YouTube', author: 'IQROKIDS CODE', authorUrl: PLAYLIST_URL, isOriginal: false },
        { order: 10, lessonNo: '8-dars (2-qism)', title: 'Koinot jangi o‘yinini yakunlash', topic: 'Loyiha', videoUrl: 'https://www.youtube.com/embed/zoZ5SdAle_E', source: 'YouTube', author: 'IQROKIDS CODE', authorUrl: PLAYLIST_URL, isOriginal: false },
      ],
    });
  }

  // 4. 6 ta o'quv moduli (har birida 3 tadan — jami 18 ta amaliy topshiriq)
  const existingModules = await prisma.module.count();
  if (existingModules < 6) {
    // Agar eski 3 modul bo'lsa, toza 6 modulga yangilaymiz (faqat hech qanday real topshirish yo'q bo'lsa yoki yangi DB bo'lsa)
    if (existingModules === 0) {
      const modulesData = [
        {
          order: 1,
          title: '1-modul. Chiziqli algoritmlar va Scratch asoslari',
          description: 'Buyruqlarni ketma-ket ulash, harakat, burilish va qalam yordamida oddiy chizmalar yaratish.',
          icon: 'compass',
          lessonTitle: '1.1. Chiziqli algoritmlar va ketma-ketlik',
          videoUrl: 'https://www.youtube.com/embed/4P15F2UrvE0',
          theory: 'Chiziqli algoritmda barcha buyruqlar yuqoridan pastga qarab aniq tartibda bir marta bajariladi. Har bir skript hodisa bloki bilan boshlanadi.',
          tasks: [
            {
              order: 1,
              title: 'Salomlashish va ilk qadam',
              difficulty: 'MAJBURIY',
              xpReward: 50,
              statement: 'Yashil bayroq bosilganda qahramon salom aytsin va oldinga kamida 80 qadam yursin.',
              expectedOutput: 'Qahramon salom xabarini chiqaradi va o‘ngga siljiydi.',
              steps: ['«Yashil bayroq bosilganda» blokini qo‘ying.', '«... deb ayt» blokini ulang.', '«80 qadam yur» blokini qo‘shing.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_say', 'scratch_say_for', 'scratch_move', 'scratch_turn_right'],
              rules: [
                { id: 'ev', label: 'Hodisa bloki bor', kind: 'requires', feature: 'events', weight: 30, hints: ['«Hodisalar» bo‘limidan yashil bayroq blokini qo‘ying.'] },
                { id: 'lk', label: 'Salomlashish bloki bor', kind: 'requires', feature: 'looks', weight: 35, hints: ['«Ko‘rinish» bo‘limidan «... deb ayt» blokini ulang.'] },
                { id: 'mt', label: 'Harakat bloki qo‘llangan', kind: 'requires', feature: 'motion', weight: 35, hints: ['«Harakat» bo‘limidan «qadam yur» blokini qo‘shing.'] },
              ],
            },
            {
              order: 2,
              title: '«L» shaklini qalam bilan chizish',
              difficulty: 'MAJBURIY',
              xpReward: 60,
              statement: 'Qalamni tushirib oldinga 80 qadam yuring, 90° buriling va yana 80 qadam yurib «L» shaklini chizing.',
              expectedOutput: 'Sahnada to‘g‘ri burchakli «L» chizmasi paydo bo‘ladi.',
              steps: ['«Qalamni tushir» blokini qo‘ying.', '«80 qadam yur», «90° buril» va «80 qadam yur» bloklarini ulang.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_pen_down', 'scratch_pen_color', 'scratch_move', 'scratch_turn_right', 'scratch_turn_left'],
              rules: [
                { id: 'ev', label: 'Hodisa bloki bor', kind: 'requires', feature: 'events', weight: 25, hints: ['Yashil bayroq blokini eng tepaga qo‘ying.'] },
                { id: 'pn', label: 'Qalam ishlatilgan', kind: 'requires', feature: 'pen', weight: 35, hints: ['«Qalamni tushir» blokini harakatdan oldin qo‘ying.'] },
                { id: 'sq', label: 'Ketma-ket harakatlar', kind: 'requires', feature: 'sequence', weight: 40, hints: ['Kamida 2 ta harakat va 1 ta burilish blokini ulang.'] },
              ],
            },
            {
              order: 3,
              title: 'Koordinata bo‘ylab sayohat',
              difficulty: 'QOSHIMCHA',
              xpReward: 70,
              statement: 'Qahramonni x: -100, y: 0 nuqtaga olib boring, qalamni tushirib x: 100, y: 60 nuqtaga chiziq torting va «Yetib keldim!» deb ayting.',
              expectedOutput: 'Diagonal chiziq chiziladi va qahramon xabar aytadi.',
              steps: ['«x: y: nuqtaga bor» blokidan foydalaning.', '«Qalamni tushir» va ikkinchi nuqtani belgilang.', 'Oxirida «... deb ayt» blokini ulang.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_goto_xy', 'scratch_pen_down', 'scratch_pen_color', 'scratch_say'],
              rules: [
                { id: 'ev', label: 'Hodisa bloki bor', kind: 'requires', feature: 'events', weight: 25, hints: ['Skriptni yashil bayroq bloki bilan boshlang.'] },
                { id: 'pn', label: 'Qalam bilan chizilgan', kind: 'requires', feature: 'pen', weight: 35, hints: ['«Qalamni tushir» blokini qo‘shing.'] },
                { id: 'lk', label: 'Yakuniy xabar bor', kind: 'requires', feature: 'looks', weight: 40, hints: ['Oxirida «... deb ayt» blokini ulang.'] },
              ],
            },
          ],
        },
        {
          order: 2,
          title: '2-modul. Takrorlanuvchi algoritmlar (Sikllar)',
          description: '«... marta takrorla» sikl bloki yordamida geometrik shakllar va naqshlar yaratish.',
          icon: 'repeat',
          lessonTitle: '2.1. Sikl bloklari bilan ishlash',
          videoUrl: 'https://www.youtube.com/embed/aqKZmLDKSOk',
          theory: 'Bir xil buyruqlar ketma-ketligini ko‘p marta qaytarish o‘rniga sikl blokidan foydalanish dasturni ixcham va tushunarli qiladi.',
          tasks: [
            {
              order: 1,
              title: 'Sikl yordamida kvadrat chizish',
              difficulty: 'MAJBURIY',
              xpReward: 80,
              statement: '«Qalamni tushir» va «4 marta takrorla» sikl blokidan foydalanib kvadrat chizing.',
              expectedOutput: 'Sahnada 4 ta teng tomonli kvadrat chiziladi.',
              steps: ['«Qalamni tushir» blokini qo‘ying.', '«4 marta takrorla» ichiga «90 qadam yur» va «90° o‘ngga buril» bloklarini joylang.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_pen_down', 'scratch_pen_color', 'scratch_repeat', 'scratch_move', 'scratch_turn_right'],
              rules: [
                { id: 'ev', label: 'Hodisa bloki bor', kind: 'requires', feature: 'events', weight: 20, hints: ['Yashil bayroq blokini qo‘ying.'] },
                { id: 'lp', label: 'Sikl bloki ishlatilgan', kind: 'requires', feature: 'loops', weight: 45, hints: ['«Boshqaruv» bo‘limidan «... marta takrorla» blokini qo‘shing.'] },
                { id: 'pn', label: 'Qalam bilan chizilgan', kind: 'requires', feature: 'pen', weight: 35, hints: ['«Qalamni tushir» blokini sikldan oldin qo‘ying.'] },
              ],
            },
            {
              order: 2,
              title: 'Teng tomonli uchburchak',
              difficulty: 'MAJBURIY',
              xpReward: 85,
              statement: '«3 marta takrorla» sikli va 120° burilish burchagi yordamida uchburchak chizing.',
              expectedOutput: 'Yopiq teng tomonli uchburchak hosil bo‘ladi.',
              steps: ['«3 marta takrorla» blokini oling.', 'Ichiga «100 qadam yur» va «120° o‘ngga buril» bloklarini joylang.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_pen_down', 'scratch_pen_color', 'scratch_repeat', 'scratch_move', 'scratch_turn_right', 'scratch_turn_left'],
              rules: [
                { id: 'lp', label: 'Sikl bloki qo‘llangan', kind: 'requires', feature: 'loops', weight: 50, hints: ['3 marta takrorlash siklini ishlating.'] },
                { id: 'pn', label: 'Qalam tushirilgan', kind: 'requires', feature: 'pen', weight: 30, hints: ['«Qalamni tushir» blokini qo‘shing.'] },
                { id: 'mt', label: 'Harakat va burilish', kind: 'requires', feature: 'motion', weight: 20, hints: ['Sikl ichida yurish va burilish bo‘lsin.'] },
              ],
            },
            {
              order: 3,
              title: 'Besh qirrali yulduz naqshi',
              difficulty: 'IJODIY',
              xpReward: 100,
              statement: 'Qalam rangini tanlang va «5 marta takrorla» sikli (144° burilish) yordamida yulduz chizing.',
              expectedOutput: 'Rangli 5 qirrali yulduz chiziladi.',
              steps: ['«Qalam rangini tanla» va «Qalamni tushir» bloklarini qo‘ying.', '«5 marta takrorla» ichida «110 qadam yur» va «144° o‘ngga buril» qiling.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_pen_down', 'scratch_pen_color', 'scratch_pen_clear', 'scratch_repeat', 'scratch_move', 'scratch_turn_right'],
              rules: [
                { id: 'lp', label: 'Sikl bloki bor', kind: 'requires', feature: 'loops', weight: 40, hints: ['«5 marta takrorla» blokini ishlating.'] },
                { id: 'pn', label: 'Qalam ishlatilgan', kind: 'requires', feature: 'pen', weight: 40, hints: ['«Qalamni tushir» blokini qo‘shing.'] },
                { id: 'ev', label: 'Hodisa bloki bor', kind: 'requires', feature: 'events', weight: 20, hints: ['Yashil bayroq blokini eng tepaga qo‘ying.'] },
              ],
            },
          ],
        },
        {
          order: 3,
          title: '3-modul. Tarmoqlanuvchi algoritmlar (Shartlar)',
          description: '«Agar ... bo‘lsa» va «aks holda» bloklari orqali dasturda mantiqiy qaror qabul qilish.',
          icon: 'git-branch',
          lessonTitle: '3.1. Shart tekshirish va operatorlar',
          videoUrl: 'https://www.youtube.com/embed/1bVM-lDPJCE',
          theory: 'Tarmoqlanuvchi algoritmda shart rost bo‘lsa birinchi tarmoq, yolg‘on bo‘lsa ikkinchi tarmoq («aks holda») bajariladi.',
          tasks: [
            {
              order: 1,
              title: 'G‘alaba shartini tekshirish',
              difficulty: 'MAJBURIY',
              xpReward: 90,
              statement: '«ball» ni 5 ga o‘rnating va «agar ball > 3 bo‘lsa» shart bloki yordamida «A’lo!» deb ayting.',
              expectedOutput: 'Shart rost bo‘lgani uchun qahramon «A’lo!» deydi.',
              steps: ['«ball ni 5 ga o‘rnat» blokini qo‘ying.', '«agar ... bo‘lsa» shart uyasiga «ball > 3» taqqoslashini qo‘ying.', 'Ichiga «A’lo!» deb ayt blokini joylang.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_set_var', 'scratch_get_var', 'scratch_if', 'scratch_compare', 'scratch_number', 'scratch_say'],
              rules: [
                { id: 'cd', label: 'Shart bloki («agar») bor', kind: 'requires', feature: 'conditionals', weight: 45, hints: ['«Boshqaruv» bo‘limidan «agar ... bo‘lsa» blokini qo‘shing.'] },
                { id: 'vr', label: 'O‘zgaruvchi ishlatilgan', kind: 'requires', feature: 'variables', weight: 30, hints: ['«ball» o‘zgaruvchisini o‘rnating.'] },
                { id: 'lk', label: 'Xabar chiqarilgan', kind: 'requires', feature: 'looks', weight: 25, hints: ['Shart ichida «... deb ayt» blokini ishlating.'] },
              ],
            },
            {
              order: 2,
              title: 'Ikki yo‘lli qaror (Agar / Aks holda)',
              difficulty: 'MAJBURIY',
              xpReward: 95,
              statement: '«agar ... bo‘lsa / aks holda» blokini ishlatib: agar «ball > 10» bo‘lsa yashil rangga, aks holda pushti rangga kiring.',
              expectedOutput: 'Qiymatga qarab qahramon rangi o‘zgaradi.',
              steps: ['«ball» qiymatini o‘rnating.', '«agar / aks holda» blokini qo‘ying.', 'Har ikki tarmoqqa «qahramon rangini ... qil» blokini joylang.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_set_var', 'scratch_get_var', 'scratch_if_else', 'scratch_compare', 'scratch_number', 'scratch_set_color', 'scratch_say'],
              rules: [
                { id: 'cd', label: 'Agar / Aks holda bloki bor', kind: 'requires', feature: 'conditionals', weight: 50, hints: ['«agar ... bo‘lsa / aks holda» blokini qo‘llang.'] },
                { id: 'lk', label: 'Ko‘rinish o‘zgartirilgan', kind: 'requires', feature: 'looks', weight: 30, hints: ['Rang yoki xabar blokini qo‘shing.'] },
                { id: 'vr', label: 'O‘zgaruvchi tekshirilgan', kind: 'requires', feature: 'variables', weight: 20, hints: ['«ball» o‘zgaruvchisidan foydalaning.'] },
              ],
            },
            {
              order: 3,
              title: 'Sikl ichida shart (Ichma-ich boshqaruv)',
              difficulty: 'IJODIY',
              xpReward: 110,
              statement: 'Sikl ichida «ball» ni 1 ga oshiring va «agar ball = 3 bo‘lsa» «Marraga yetdim!» deb ayting.',
              expectedOutput: '3-takrorlanishda shart bajarilib xabar chiqadi.',
              steps: ['«ball ni 0 ga o‘rnat» qiling.', '«4 marta takrorla» ichida «ball ni 1 ga o‘zgartir» va «agar ball = 3» blokini joylang.'],
              allowedBlocks: [],
              rules: [
                { id: 'ns', label: 'Ichma-ich boshqaruv (sikl + shart)', kind: 'requires', feature: 'nested', weight: 50, hints: ['«agar» blokini «takrorla» bloki ichiga joylang.'] },
                { id: 'vr', label: 'O‘zgaruvchi oshirilgan', kind: 'requires', feature: 'variables', weight: 30, hints: ['«ball ni 1 ga o‘zgartir» blokini ishlating.'] },
                { id: 'lk', label: 'Xabar chiqarilgan', kind: 'requires', feature: 'looks', weight: 20, hints: ['«... deb ayt» blokini qo‘shing.'] },
              ],
            },
          ],
        },
        {
          order: 4,
          title: '4-modul. O‘zgaruvchilar va hisoblashlar',
          description: 'Ma’lumotlarni o‘zgaruvchilarda saqlash, hisoblagichlar yaratish va qiymatlarni kuzatish.',
          icon: 'database',
          lessonTitle: '4.1. O‘zgaruvchilar bilan ishlash',
          videoUrl: 'https://www.youtube.com/embed/Sw3TFJf5KnY',
          theory: 'O‘zgaruvchi — dastur davomida o‘zgarib turadigan son yoki qiymatni saqlovchi xotira katakchasi. Sahnada uning joriy qiymatini kuzatish mumkin.',
          tasks: [
            {
              order: 1,
              title: 'Ball hisoblagich yaratish',
              difficulty: 'MAJBURIY',
              xpReward: 80,
              statement: '«ball» ni 0 ga o‘rnating, so‘ngra sikl yordamida uni 5 marta 2 ga oshiring.',
              expectedOutput: 'Dastur oxirida «ball» qiymati 10 ga teng bo‘ladi.',
              steps: ['«ball ni 0 ga o‘rnat» blokini qo‘ying.', '«5 marta takrorla» ichida «ball ni 2 ga o‘zgartir» qiling.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_set_var', 'scratch_change_var', 'scratch_repeat', 'scratch_wait'],
              rules: [
                { id: 'vr', label: 'O‘zgaruvchi ishlatilgan', kind: 'requires', feature: 'variables', weight: 50, hints: ['«O‘zgaruvchilar» bo‘limidan o‘rnatish va o‘zgartirish bloklarini qo‘shing.'] },
                { id: 'lp', label: 'Sikl qo‘llangan', kind: 'requires', feature: 'loops', weight: 30, hints: ['«... marta takrorla» blokidan foydalaning.'] },
                { id: 'ev', label: 'Hodisa bloki bor', kind: 'requires', feature: 'events', weight: 20, hints: ['Yashil bayroq blokini qo‘ying.'] },
              ],
            },
            {
              order: 2,
              title: 'Qadam sanagich',
              difficulty: 'MAJBURIY',
              xpReward: 90,
              statement: 'Har safar qahramon 30 qadam yurganda «qadam» o‘zgaruvchisini 1 ga oshiring (4 marta takrorlang).',
              expectedOutput: 'Qahramon 120 piksel siljiydi va «qadam» = 4 bo‘ladi.',
              steps: ['«qadam ni 0 ga o‘rnat» qiling.', '«4 marta takrorla» ichida «30 qadam yur» va «qadam ni 1 ga o‘zgartir» bloklarini ulang.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_set_var', 'scratch_change_var', 'scratch_repeat', 'scratch_move'],
              rules: [
                { id: 'vr', label: 'O‘zgaruvchi o‘zgartirilgan', kind: 'requires', feature: 'variables', weight: 40, hints: ['«qadam» o‘zgaruvchisini oshiring.'] },
                { id: 'mt', label: 'Harakat bor', kind: 'requires', feature: 'motion', weight: 30, hints: ['«qadam yur» blokini sikl ichiga qo‘ying.'] },
                { id: 'lp', label: 'Sikl ishlatilgan', kind: 'requires', feature: 'loops', weight: 30, hints: ['«4 marta takrorla» blokini qo‘shing.'] },
              ],
            },
            {
              order: 3,
              title: 'Ikki o‘zgaruvchili hisob',
              difficulty: 'QOSHIMCHA',
              xpReward: 100,
              statement: '«ball» va «hisob» o‘zgaruvchilarini sozlang, siklda oshiring va shart tekshirib g‘olib xabarini chiqaring.',
              expectedOutput: 'O‘zgaruvchilar qiymati yangilanadi va shart bajarilganda xabar chiqadi.',
              steps: ['«ball» va «hisob» ni boshlang‘ich qiymatga o‘rnating.', 'Sikl va shart blokini birgalikda qo‘llang.'],
              allowedBlocks: [],
              rules: [
                { id: 'vr', label: 'O‘zgaruvchilar qo‘llangan', kind: 'requires', feature: 'variables', weight: 35, hints: ['O‘zgaruvchilarni o‘rnating va o‘zgartiring.'] },
                { id: 'cd', label: 'Shart bloki bor', kind: 'requires', feature: 'conditionals', weight: 35, hints: ['«agar» blokini qo‘shing.'] },
                { id: 'lp', label: 'Sikl bor', kind: 'requires', feature: 'loops', weight: 30, hints: ['Takrorlash blokidan foydalaning.'] },
              ],
            },
          ],
        },
        {
          order: 5,
          title: '5-modul. Hodisalar va o‘zaro ta’sir',
          description: 'Klaviatura tugmalari, bir nechta hodisalar va qahramon ko‘rinishini interaktiv boshqarish.',
          icon: 'zap',
          lessonTitle: '5.1. Hodisalar bilan boshqaruv',
          videoUrl: 'https://www.youtube.com/embed/_4G9smNVcDw',
          theory: 'Hodisaga asoslangan dasturlashda skriptlar foydalanuvchi harakati (yashil bayroq yoki tugma bosilishi) ga javoban ishga tushadi.',
          tasks: [
            {
              order: 1,
              title: 'Interaktiv rang va o‘lcham',
              difficulty: 'MAJBURIY',
              xpReward: 85,
              statement: 'Yashil bayroq bosilganda qahramon rangini o‘zgartirsin, o‘lchamini kattalashtirsin va «Tayyor!» deb aytsin.',
              expectedOutput: 'Qahramon rangi va o‘lchami o‘zgarib xabar ko‘rinadi.',
              steps: ['Yashil bayroq hodisasini qo‘ying.', '«qahramon rangini ... qil», «o‘lchamni 20 ga o‘zgartir» va «... deb ayt» bloklarini ulang.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_set_color', 'scratch_change_size', 'scratch_say', 'scratch_wait'],
              rules: [
                { id: 'ev', label: 'Hodisa bloki bor', kind: 'requires', feature: 'events', weight: 30, hints: ['Yashil bayroq blokini qo‘ying.'] },
                { id: 'lk', label: 'Ko‘rinish bloklari qo‘llangan', kind: 'requires', feature: 'looks', weight: 40, hints: ['Rang, o‘lcham va aytish bloklarini ulang.'] },
                { id: 'sq', label: 'Ketma-ketlik bor', kind: 'requires', feature: 'sequence', weight: 30, hints: ['Kamida 3 ta blokni ketma-ket ulang.'] },
              ],
            },
            {
              order: 2,
              title: 'Klaviatura hodisasi bilan harakat',
              difficulty: 'MAJBURIY',
              xpReward: 95,
              statement: '«Tugma bosilganda» hodisa blokini qo‘shing va harakat hamda burilish bloklarini ulang.',
              expectedOutput: 'Tugma hodisasi va yashil bayroq skriptlari tayyorlanadi.',
              steps: ['«Hodisalar» bo‘limidan «tugmasi bosilganda» blokini oling.', 'Uning ostiga «40 qadam yur» va «o‘ngga buril» bloklarini ulang.'],
              allowedBlocks: ['scratch_when_flag', 'scratch_when_key', 'scratch_move', 'scratch_turn_right', 'scratch_turn_left', 'scratch_say'],
              rules: [
                { id: 'ev', label: 'Hodisa bloki ishlatilgan', kind: 'requires', feature: 'events', weight: 50, hints: ['«Hodisalar» bo‘limidan hodisa blokini qo‘ying.'] },
                { id: 'mt', label: 'Harakat bloki bor', kind: 'requires', feature: 'motion', weight: 50, hints: ['Harakat va burilish bloklarini ulang.'] },
              ],
            },
            {
              order: 3,
              title: 'Parallel ikki skript',
              difficulty: 'IJODIY',
              xpReward: 110,
              statement: 'Ikkita alohida «Yashil bayroq bosilganda» skriptini tuzing: biri harakatlantirsin, ikkinchisi xabar aytsin.',
              expectedOutput: 'Parallelizm: bir vaqtda ikkita hodisa bloki ishlaydi.',
              steps: ['Ish maydoniga 2 ta «Yashil bayroq bosilganda» blokini qo‘ying.', 'Biriga harakat, ikkinchisiga ko‘rinish blokini ulang.'],
              allowedBlocks: [],
              rules: [
                { id: 'pr', label: 'Parallel skriptlar tuzilgan', kind: 'requires', feature: 'parallelism', weight: 50, hints: ['Ikkita alohida «Yashil bayroq bosilganda» blokini joylang.'] },
                { id: 'mt', label: 'Harakat bor', kind: 'requires', feature: 'motion', weight: 25, hints: ['Birinchi skriptga harakat bloki ulang.'] },
                { id: 'lk', label: 'Ko‘rinish bor', kind: 'requires', feature: 'looks', weight: 25, hints: ['Ikkinchi skriptga «... deb ayt» bloki ulang.'] },
              ],
            },
          ],
        },
        {
          order: 6,
          title: '6-modul. Yakuniy mini-loyiha',
          description: 'Barcha o‘rganilgan algoritmik tuzilmalarni birlashtirib, mustaqil ijodiy loyiha yaratish.',
          icon: 'sparkles',
          lessonTitle: '6.1. Mustaqil Scratch loyihasini yaratish',
          videoUrl: 'https://www.youtube.com/embed/Ic3wZcnm0bo',
          theory: 'Haqiqiy dasturda hodisa, ketma-ketlik, sikl, shart va o‘zgaruvchilar birgalikda ishlaydi. Yakuniy loyihangizda ularni erkin qo‘llang.',
          tasks: [
            {
              order: 1,
              title: 'Interaktiv animatsion hikoya',
              difficulty: 'MAJBURIY',
              xpReward: 110,
              statement: 'Qahramon harakatlanib, rangini o‘zgartirib va sikl yordamida kamida 2 ta xabar aytadigan qisqa sahna tuzing.',
              expectedOutput: 'To‘liq animatsiyali qisqa hikoya ijro etiladi.',
              steps: ['Hodisa, harakat, ko‘rinish va sikl bloklarini uyg‘unlashtiring.'],
              allowedBlocks: [],
              rules: [
                { id: 'ev', label: 'Hodisa bloki bor', kind: 'requires', feature: 'events', weight: 25, hints: ['Yashil bayroq blokini qo‘ying.'] },
                { id: 'lp', label: 'Sikl qo‘llangan', kind: 'requires', feature: 'loops', weight: 35, hints: ['Takrorlash blokidan foydalaning.'] },
                { id: 'lk', label: 'Ko‘rinish va muloqot', kind: 'requires', feature: 'looks', weight: 40, hints: ['Xabar va rang/o‘lcham bloklarini qo‘shing.'] },
              ],
            },
            {
              order: 2,
              title: 'Geometrik naqsh generatori',
              difficulty: 'QOSHIMCHA',
              xpReward: 120,
              statement: 'Ichma-ich sikl va qalam yordamida ko‘p qirrali murakkab geometrik naqsh chizing.',
              expectedOutput: 'Sahnada chiroyli takrorlanuvchi naqsh chiziladi.',
              steps: ['Tashqi sikl ichiga ichki sikl (masalan kvadrat) va kichik burilish (30°) qo‘ying.'],
              allowedBlocks: [],
              rules: [
                { id: 'ns', label: 'Ichma-ich sikl bor', kind: 'requires', feature: 'nested', weight: 50, hints: ['Bitta «takrorla» blokini boshqasining ichiga joylang.'] },
                { id: 'pn', label: 'Qalam bilan chizilgan', kind: 'requires', feature: 'pen', weight: 30, hints: ['«Qalamni tushir» blokini qo‘shing.'] },
                { id: 'mt', label: 'Harakat va burilish', kind: 'requires', feature: 'motion', weight: 20, hints: ['Yurish va burilish bloklarini ishlating.'] },
              ],
            },
            {
              order: 3,
              title: 'Yakuniy mini-o‘yin: Hisoblagichli sarguzasht',
              difficulty: 'IJODIY',
              xpReward: 150,
              statement: 'Hodisa, sikl, o‘zgaruvchi («ball») va shart («agar») bloklarining barchasini o‘z ichiga olgan mini-o‘yin yarating.',
              expectedOutput: 'Barcha 4 asosiy algoritmik tuzilma birgalikda ishlaydi.',
              steps: ['«ball» ni 0 ga o‘rnating.', 'Siklda harakatlantirib ballni oshiring.', 'Shart tekshirib g‘alaba xabarini chiqaring.'],
              allowedBlocks: [],
              rules: [
                { id: 'lp', label: 'Sikl qo‘llangan', kind: 'requires', feature: 'loops', weight: 25, hints: ['Takrorlash blokini qo‘shing.'] },
                { id: 'cd', label: 'Shart bloki bor', kind: 'requires', feature: 'conditionals', weight: 25, hints: ['«agar» blokini qo‘shing.'] },
                { id: 'vr', label: 'O‘zgaruvchi ishlatilgan', kind: 'requires', feature: 'variables', weight: 25, hints: ['«ball» o‘zgaruvchisini ishlating.'] },
                { id: 'mt', label: 'Harakat va ko‘rinish', kind: 'requires', feature: 'motion', weight: 25, hints: ['Harakat blokini qo‘shing.'] },
              ],
            },
          ],
        },
      ];

      for (const m of modulesData) {
        await prisma.module.create({
          data: {
            order: m.order,
            title: m.title,
            description: m.description,
            grade: TARGET_GRADE,
            icon: m.icon,
            lessons: {
              create: [
                {
                  order: 1,
                  title: m.lessonTitle,
                  videoUrl: m.videoUrl,
                  videoSource: 'YouTube',
                  videoAuthor: 'IQROKIDS CODE',
                  videoAuthorUrl: 'https://youtube.com/playlist?list=PLDBFjb87zfuH5PHgrri7VQIJ0CWZ0aIa8',
                  theory: m.theory,
                  durationMinutes: 15,
                  videoChapters: JSON.stringify([
                    { time: '0:00', label: 'Mavzu tushunchasi' },
                    { time: '3:00', label: 'Bloklar namoyishi' },
                    { time: '6:30', label: 'Amaliy misol' },
                  ]),
                  tasks: {
                    create: m.tasks.map((t) => ({
                      order: t.order,
                      title: t.title,
                      difficulty: t.difficulty,
                      xpReward: t.xpReward,
                      statement: t.statement,
                      expectedOutput: t.expectedOutput,
                      steps: JSON.stringify(t.steps),
                      allowedBlocks: JSON.stringify(t.allowedBlocks),
                      rules: JSON.stringify(t.rules),
                    })),
                  },
                },
              ],
            },
          },
        });
      }
    }
  }

  // 5. BMI 3-bob: 30 ta mavzulashtirilgan test savoli (PRE, POST va 6 ta mavzu)
  const qCount = await prisma.testQuestion.count();
  if (qCount < 25) {
    const questions = [
      // PRE-TEST (6 savol)
      { testType: 'PRE', order: 1, topic: 'Chiziqli algoritmlar', question: 'Chiziqli algoritmda buyruqlar qanday tartibda bajariladi?', options: ['Tasodifiy tartibda', 'Yuqoridan pastga ketma-ket bir marta', 'Faqat shart rost bo‘lganda', 'Cheksiz takrorlanib'], correctIndex: 1 },
      { testType: 'PRE', order: 2, topic: 'Scratch asoslari', question: 'Scratch muhitida dasturni ishga tushiruvchi asosiy hodisa bloki qaysi?', options: ['10 qadam yur', 'Yashil bayroq bosilganda', 'Qalamni tushir', 'Salom deb ayt'], correctIndex: 1 },
      { testType: 'PRE', order: 3, topic: 'Sikllar', question: 'Kvadrat chizishda 4 ta teng tomonni chizish uchun qaysi blok eng qulay?', options: ['4 marta takrorla', 'Agar ... bo‘lsa', 'Qalamni ko‘tar', 'O‘lchamni o‘zgartir'], correctIndex: 0 },
      { testType: 'PRE', order: 4, topic: 'Shartlar', question: '«Agar ball > 5 bo‘lsa» bloki qaysi algoritm turiga kiradi?', options: ['Chiziqli', 'Tarmoqlanuvchi', 'Faqat grafik', 'Tovushli'], correctIndex: 1 },
      { testType: 'PRE', order: 5, topic: 'O‘zgaruvchilar', question: 'O‘yinda o‘quvchining ballini saqlash va oshirish uchun nima ishlatiladi?', options: ['Sahna foni', 'O‘zgaruvchi', 'Qalam rangi', 'Kutish bloki'], correctIndex: 1 },
      { testType: 'PRE', order: 6, topic: 'Hodisalar', question: 'Spraytni klaviatura tugmasi orqali boshqarish qaysi kategoriya blokida joylashgan?', options: ['Hodisalar', 'Qalam', 'Operatorlar', 'Ko‘rinish'], correctIndex: 0 },

      // POST-TEST (6 savol)
      { testType: 'POST', order: 1, topic: 'Sikllar', question: 'Teng tomonli uchburchak chizish uchun «3 marta takrorla» ichida necha daraja burilish kerak?', options: ['60°', '90°', '120°', '180°'], correctIndex: 2 },
      { testType: 'POST', order: 2, topic: 'Shartlar', question: '«Agar ... bo‘lsa / aks holda» blokida shart yolg‘on bo‘lsa qaysi qism bajariladi?', options: ['Birinchi qism', 'Aks holda qismi', 'Dastur o‘chadi', 'Ikkalasi ham bajariladi'], correctIndex: 1 },
      { testType: 'POST', order: 3, topic: 'O‘zgaruvchilar', question: '«ball = 0» qilib, «5 marta takrorla» ichida «ball ni 2 ga o‘zgartir» bajarilsa, ball nechaga teng bo‘ladi?', options: ['5', '7', '10', '12'], correctIndex: 2 },
      { testType: 'POST', order: 4, topic: 'Hodisalar', question: 'Bitta loyihada ikkita «Yashil bayroq bosilganda» skripti bo‘lsa nima sodir bo‘ladi?', options: ['Xato chiqadi', 'Faqat birinchisi ishlaydi', 'Ikkala skript bir vaqtda parallel ishlaydi', 'Ikkinchisi o‘chib ketadi'], correctIndex: 2 },
      { testType: 'POST', order: 5, topic: 'Chiziqli algoritmlar', question: 'Murakkab loyihani kichik, mustaqil qismlarga ajratish qanday ataladi?', options: ['Dekompozitsiya', 'Sintaksis', 'Shifrlash', 'Kompilyatsiya'], correctIndex: 0 },
      { testType: 'POST', order: 6, topic: 'Sikllar', question: '5 qirrali yulduz chizish uchun «5 marta takrorla» ichida necha daraja burilish ishlatiladi?', options: ['72°', '90°', '120°', '144°'], correctIndex: 3 },

      // MAVZULASHTIRILGAN TESTLAR (18 ta qo'shimcha savol — har mavzuda ko'plab savollar)
      { testType: 'TOPIC', order: 1, topic: 'Chiziqli algoritmlar', question: 'Sahna markazining koordinatasi nechaga teng?', options: ['(100, 100)', '(0, 0)', '(-100, 0)', '(50, 50)'], correctIndex: 1 },
      { testType: 'TOPIC', order: 2, topic: 'Chiziqli algoritmlar', question: 'Sprayt o‘ngga harakatlanganda qaysi koordinata oshadi?', options: ['Y koordinata', 'X koordinata', 'Ikkalasi kamayadi', 'Hech biri o‘zgarmaydi'], correctIndex: 1 },
      { testType: 'TOPIC', order: 3, topic: 'Chiziqli algoritmlar', question: 'Qalam bilan chiziq qoldirish uchun harakatdan oldin qaysi blok qo‘yiladi?', options: ['Qalamni ko‘tar', 'Qalamni tushir', 'O‘lchamni o‘zgartir', 'Kutish'], correctIndex: 1 },

      { testType: 'TOPIC', order: 4, topic: 'Sikllar', question: 'Aylana chizish uchun «36 marta takrorla» ichida necha daraja burilish kerak?', options: ['5°', '10°', '30°', '45°'], correctIndex: 1 },
      { testType: 'TOPIC', order: 5, topic: 'Sikllar', question: 'Bitta «takrorla» blokining ichiga boshqa «takrorla» blokini joylash nima deyiladi?', options: ['Chiziqli algoritm', 'Ichma-ich sikl', 'O‘zgaruvchi', 'Hodisa'], correctIndex: 1 },
      { testType: 'TOPIC', order: 6, topic: 'Sikllar', question: 'Kvadrat chizishda 8 ta harakat bloki o‘rniga sikl ishlatsak qanday foyda bo‘ladi?', options: ['Kod qisqa va tushunarli bo‘ladi', 'Rang yo‘qoladi', 'Sprayt sekinlashadi', 'Hech qanday foyda yo‘q'], correctIndex: 0 },

      { testType: 'TOPIC', order: 7, topic: 'Shartlar', question: '«ball = 7» bo‘lsa, «ball > 10» mantiqiy ifodasi qanday qiymat qaytaradi?', options: ['Rost (true)', 'Yolg‘on (false)', '10', '7'], correctIndex: 1 },
      { testType: 'TOPIC', order: 8, topic: 'Shartlar', question: 'Taqqoslash bloklari (>, <, =) Scratchda qaysi kategoriyada joylashgan?', options: ['Harakat', 'Operatorlar', 'Tovush', 'Qalam'], correctIndex: 1 },
      { testType: 'TOPIC', order: 9, topic: 'Shartlar', question: 'Ikki xil natijadan birini tanlash uchun qaysi blok ishlatiladi?', options: ['... marta takrorla', 'Agar ... bo‘lsa / aks holda', 'Qalamni tushir', '10 qadam yur'], correctIndex: 1 },

      { testType: 'TOPIC', order: 10, topic: 'O‘zgaruvchilar', question: 'O‘yin qayta boshlanganda «ball» ni 0 qilish uchun qaysi blok kerak?', options: ['ball ni 0 ga o‘rnat', 'ball ni 0 ga o‘zgartir', 'ball ni o‘chir', '10 qadam yur'], correctIndex: 0 },
      { testType: 'TOPIC', order: 11, topic: 'O‘zgaruvchilar', question: '«hisob = 4» edi. «hisob ni 3 ga o‘zgartir» bajarilgach qiymati nechaga teng bo‘ladi?', options: ['3', '4', '7', '12'], correctIndex: 2 },
      { testType: 'TOPIC', order: 12, topic: 'O‘zgaruvchilar', question: 'Qaysi birini o‘zgaruvchida saqlash eng mantiqiy?', options: ['O‘yin balli va hayot soni', 'Monitor o‘lchami', 'Klaviatura rangi', 'Sinf eshigi'], correctIndex: 0 },

      { testType: 'TOPIC', order: 13, topic: 'Hodisalar', question: 'Hodisa bloklarining shakli nimasi bilan farq qiladi?', options: ['Ustiga boshqa blok ulanmaydi (qalpoqchali)', 'Uchburchak bo‘ladi', 'Faqat qora rangda', 'Ostiga blok ulanmaydi'], correctIndex: 0 },
      { testType: 'TOPIC', order: 14, topic: 'Hodisalar', question: 'Bo‘shliq (Space) tugmasi bosilganda qahramon sakrashi uchun qaysi blok kerak?', options: ['Tugmasi bosilganda', 'Qalamni tushir', 'Chizmani tozala', 'O‘lchamni o‘zgartir'], correctIndex: 0 },
      { testType: 'TOPIC', order: 15, topic: 'Hodisalar', question: 'Bir nechta skriptning bir vaqtda bajarilishi qanday nomlanadi?', options: ['Parallelizm', 'Ketma-ketlik', 'Xeshlash', 'Sikl'], correctIndex: 0 },

      { testType: 'TOPIC', order: 16, topic: 'Scratch asoslari', question: 'Scratch sahnasida harakatlanuvchi obyekt nima deb ataladi?', options: ['Sprayt', 'Server', 'Fayl', 'Brauzer'], correctIndex: 0 },
      { testType: 'TOPIC', order: 17, topic: 'Scratch asoslari', question: 'Qahramon gapirishi uchun qaysi kategoriya blokidan foydalaniladi?', options: ['Harakat', 'Ko‘rinish', 'Qalam', 'Operatorlar'], correctIndex: 1 },
      { testType: 'TOPIC', order: 18, topic: 'Scratch asoslari', question: 'Bloklardan hosil bo‘lgan matnli algoritm ko‘rinishi nima deyiladi?', options: ['Psevdokod', 'Rasm', 'Audio', 'Video'], correctIndex: 0 },
    ];
    // Avoid duplicates on re-seed
    for (const q of questions) {
      const exists = await prisma.testQuestion.findFirst({ where: { question: q.question } });
      if (!exists) {
        await prisma.testQuestion.create({ data: { ...q, options: JSON.stringify(q.options) } });
      }
    }
  }

  // 6. Demo topshirishlar va Demo Pre/Post/Likert (barchasi isDemo: true bilan ajratilgan!)
  const subCount = await prisma.submission.count();
  const allTasks = await prisma.task.findMany({ orderBy: { order: 'asc' } });
  if (subCount === 0 && allTasks.length > 0) {
    const demoScores = [
      { student: students[0], score: 90 },
      { student: students[1], score: 100 },
      { student: students[2], score: 85 },
      { student: students[3], score: 65 },
      { student: students[4], score: 100 },
    ];
    for (const item of demoScores) {
      const sub = await prisma.submission.create({
        data: {
          taskId: allTasks[0].id,
          studentId: item.student.id,
          workspace: JSON.stringify({ blocks: { blocks: [] } }),
          pseudocode: 'funksiya yashilBayroqBosilganda():\n  ayt("Salom!");\n  yur(80);',
          status: 'DONE',
          attempt: 1,
          isDemo: true,
        },
      });
      await prisma.assessment.create({
        data: {
          submissionId: sub.id,
          score: item.score,
          profile: JSON.stringify({ blockCount: 4, sequence: true, loops: item.score >= 90, conditionals: false, variables: false, events: ['scratch_when_flag'], motion: true, looks: true, pen: false }),
          feedback: JSON.stringify({ praise: ['Asosiy mezonlar bajarildi.'], hints: [], passedRules: ['Hodisa bloki'], failedRules: [], ctScore: Math.round(item.score * 0.85) }),
        },
      });
    }
  }

  console.log(`Seed muvaffaqiyatli yakunlandi (${TARGET_GRADE}, 6 modul, 18 topshiriq, 10 video, 10 test savoli)!`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
