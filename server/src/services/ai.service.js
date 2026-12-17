import { prisma } from '../config/prisma.js';
import { analyzeWorkspace } from './evaluator.service.js';

async function callGemini(prompt, maxOutputTokens = 320) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens },
        }),
      }
    );
    if (!resp.ok) return null;
    const data = await resp.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch {
    return null;
  }
}

export async function generateAiAdvice({ taskTitle, taskStatement, pseudocode, profile, rules, userQuestion, attempt }) {
  const prompt = `Sen 5–6-sinf o'quvchilariga Scratch blokli dasturlashni o'rgatuvchi mehribon va aqlli ustoz AI yordamchisan.
Tayyor yechimni to'g'ridan-to'g'ri aytma! O'quvchini o'ylashga undaydigan o'zbek tilida (lotin) 2-3 jumlalik yo'naltiruvchi maslahat ber.
Topshiriq: ${taskTitle}
Sharti: ${taskStatement}
Psevdokod: ${pseudocode || '(Hali bloklar qo‘yilmagan)'}
Urinish: ${attempt}
${userQuestion ? `Savol: ${userQuestion}` : ''}`;

  const geminiText = await callGemini(prompt, 240);
  if (geminiText) {
    return {
      source: 'gemini',
      message: geminiText,
      nextStep: 'Bloklarni o‘zgartirib, yashil bayroqchani bosing va natijani kuzating.',
    };
  }

  const p = profile;
  const q = (userQuestion || '').toLowerCase();

  if (q.includes('sikl') || q.includes('takror')) {
    return {
      source: 'local',
      message: 'Sikl — bir xil buyruqlarni qayta-qayta yozmasdan bajarish usuli. «Boshqaruv» bo‘limidan «... marta takrorla» blokini olib, ichiga takrorlanadigan harakatlarni joylang.',
      nextStep: 'Takrorlanish sonini shakl tomonlari soniga moslang.',
    };
  }
  if (p.blockCount === 0) {
    return {
      source: 'local',
      message: 'Boshlash uchun «Hodisalar» bo‘limidan «Yashil bayroq bosilganda» blokini ish maydoniga tortib keling.',
      nextStep: 'Keyin uning ostiga birinchi harakat yoki ko‘rinish blokini ulang.',
    };
  }
  if (p.events.length === 0) {
    return {
      source: 'local',
      message: 'Bloklar joylangan, lekin dastur qachon ishga tushishi belgilanmagan. Eng tepaga «Yashil bayroq bosilganda» blokini ulang!',
      nextStep: '«Hodisalar» kategoriyasini oching.',
    };
  }
  if (rules.some((r) => r.kind === 'requires' && r.feature === 'loops') && !p.loops) {
    return {
      source: 'local',
      message: attempt >= 2
        ? '«Boshqaruv» bo‘limidagi «... marta takrorla» blokidan foydalaning va takrorlanadigan bloklarni uning ichiga joylang.'
        : 'Qaysi harakatlar bir necha marta qaytarilmoqda? Ularni bitta sikl bloki ichiga yig‘sa bo‘ladimi?',
      nextStep: '«Boshqaruv» bo‘limidan takrorlash blokini sinab ko‘ring.',
    };
  }
  if (rules.some((r) => r.kind === 'requires' && r.feature === 'conditionals') && !p.conditionals) {
    return {
      source: 'local',
      message: 'Bu topshiriqda dastur shartga qarab qaror qabul qilishi kerak. «Boshqaruv» bo‘limidan «agar ... bo‘lsa» blokini qo‘shing.',
      nextStep: 'Shart uyasiga «Operatorlar» blokini joylang.',
    };
  }
  if (rules.some((r) => r.kind === 'requires' && r.feature === 'pen') && !p.pen) {
    return {
      source: 'local',
      message: 'Sprayt yurmoqda, lekin ortidan chiziq qolmayapti! Harakatdan oldin «Qalamni tushir» blokini qo‘shing.',
      nextStep: '«Qalam» kategoriyasidan «Qalamni tushir» blokini oling.',
    };
  }

  return {
    source: 'local',
    message: `Yaxshi ketayapsiz! Skriptingizda ${p.blockCount} ta blok bor. «Ishga tushirish» tugmasini bosib sahnadagi natijani topshiriq sharti bilan solishtiring.`,
    nextStep: 'Tayyor bo‘lgach, «Tekshirish» tugmasini bosing.',
  };
}

export async function getTaskAdvice({ taskId, taskTitle, taskStatement, workspace, pseudocode, question, attempt }) {
  let rules = [];
  let title = taskTitle || 'Erkin Scratch loyihasi';
  let statement = taskStatement || 'O‘zingizning ijodiy algoritmingizni tuzing.';

  if (taskId) {
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (task) {
      title = task.title;
      statement = task.statement;
      rules = JSON.parse(task.rules || '[]');
    }
  }

  const profile = analyzeWorkspace(workspace);
  const advice = await generateAiAdvice({
    taskTitle: title,
    taskStatement: statement,
    pseudocode: String(pseudocode || ''),
    profile,
    rules,
    userQuestion: question ? String(question) : undefined,
    attempt: Number(attempt) || 1,
  });
  return { ...advice, profile };
}

// Rich offline knowledge base so every question gets a specific, useful, non-repetitive Uzbek answer
const KNOWLEDGE_TOPICS = [
  {
    keywords: ['salom', 'assalom', 'qalaysan', 'qaley', 'hello', 'hi'],
    reply: 'Assalomu alaykum! Men QADAM AI ustoziman. Sizga Scratch bloklari, sikl, shart, o‘zgaruvchi, geometrik shakllar chizish yoki o‘yin yasashda yordam beraman. Nima haqida bilishni xohlaysiz?',
  },
  {
    keywords: ['scratch nima', 'skretch', 'blokli dasturlash'],
    reply: 'Scratch — MIT universiteti yaratgan vizual blokli dasturlash muhiti. Unda kod yozish o‘rniga rangli bloklarni lego kabi ulab, animatsiya, hikoya va o‘yinlar yaratiladi. Bu sintaksis xatolarini yo‘qotib, mantiqiy fikrlashga e’tibor qaratish imkonini beradi.',
  },
  {
    keywords: ['kvadrat', 'to‘rtburchak', 'tortburchak'],
    reply: 'Kvadrat chizish algoritmi:\n1) «Yashil bayroq bosilganda»\n2) «Qalamni tushir»\n3) «4 marta takrorla» ichida: «90 qadam yur» va «90° o‘ngga buril».\nNega 90°? Chunki to‘liq aylanish 360° va 360 ÷ 4 = 90°!',
  },
  {
    keywords: ['uchburchak', '120'],
    reply: 'Teng tomonli uchburchak chizish uchun:\n1) «Qalamni tushir»\n2) «3 marta takrorla» ichida: «100 qadam yur» va «120° o‘ngga buril».\nDiqqat: ichki burchak 60°, lekin sprayt tashqi burchakka buriladi (360 ÷ 3 = 120°)!',
  },
  {
    keywords: ['yulduz', 'naqsh', '144', 'spiral', 'gul'],
    reply: '5 qirrali yulduz siri: «Qalamni tushir» + «5 marta takrorla» ichida «110 qadam yur» va «144° o‘ngga buril».\nMurakkab gul naqshi uchun esa bitta siklni boshqa sikl ichiga joylab (ichma-ich sikl), har safar 30° yoki 45° burilib chizing!',
  },
  {
    keywords: ['aylana', 'doira'],
    reply: 'Scratchda aylana chizish uchun «36 marta takrorla» ichida «10 qadam yur» va «10° o‘ngga buril» bloklarini joylang (36 × 10° = 360° — to‘liq aylana hosil bo‘ladi!).',
  },
  {
    keywords: ['sikl', 'takror', 'loop', 'forever'],
    reply: 'Sikl (takrorlanuvchi algoritm) bir xil amallarni qisqa yozish uchun ishlatiladi. Masalan, 10 ta bir xil blok o‘rniga bitta «10 marta takrorla» bloki qo‘yiladi. QADAM Studiyasida u «Boshqaruv» (to‘q sariq) kategoriyasida joylashgan.',
  },
  {
    keywords: ['shart', 'agar', 'aks holda', 'if', 'else', 'tarmoqlan'],
    reply: 'Tarmoqlanuvchi algoritmda «agar ... bo‘lsa» va «aks holda» bloklari ishlatiladi:\n• Shart rost bo‘lsa — yuqori qism bajariladi.\n• Shart yolg‘on bo‘lsa — «aks holda» qismi bajariladi.\nMasalan: «agar ball > 5 bo‘lsa» → «G‘alaba!», aks holda → «Yana harakat qil».',
  },
  {
    keywords: ['o‘zgaruvchi', 'ozgaruvchi', 'ball', 'hisob', 'variable'],
    reply: 'O‘zgaruvchi — dastur davomida o‘zgaradigan qiymatni (masalan, o‘yin balli, qadamlar soni) saqlaydigan quti.\n• Dastur boshida: «ball ni 0 ga o‘rnat»\n• Yutuq bo‘lganda: «ball ni 1 ga o‘zgartir»\nSahnaning pastida o‘zgaruvchi qiymati jonli ko‘rinib turadi.',
  },
  {
    keywords: ['koordinata', 'x:', 'y:', 'nuqta', 'sahna'],
    reply: 'Sahna markazi (x: 0, y: 0) nuqtada joylashgan:\n• O‘ngga yurish → X oshadi (musbat)\n• Chapga yurish → X kamayadi (manfiy)\n• Yuqoriga → Y oshadi, pastga → Y kamayadi.\n«x: ... y: ... nuqtaga bor» bloki qahramonni bir zumda kerakli joyga ko‘chiradi.',
  },
  {
    keywords: ['hodisa', 'bayroq', 'tugma', 'klaviatura', 'parallel'],
    reply: 'Hodisa bloklari («Hodisalar» — sariq) skriptni ishga tushiradi:\n• «Yashil bayroq bosilganda» — dasturni boshlaydi.\n• «Tugma bosilganda» — klaviatura orqali boshqaruv.\nAgar 2 ta alohida «Yashil bayroq» skripti qo‘ysangiz, ular bir vaqtda (parallel) ishlaydi!',
  },
  {
    keywords: ['qalam', 'chiz', 'pen', 'rang'],
    reply: '«Qalam» (yashil-moviy) bo‘limi qahramon harakatlanganda ortidan chiziq qoldirish uchun kerak:\n• «Qalamni tushir» — chizishni boshlaydi\n• «Qalamni ko‘tar» — iz qoldirmay yuradi\n• «Qalam rangini ... qil» — chiziq rangini o‘zgartiradi\n• «Chizmani tozala» — sahnani tozalaydi.',
  },
  {
    keywords: ['xato', 'debug', 'ishlamayapti', 'nega', 'muammo'],
    reply: 'Dasturdagi xatoni (bug) topishning 3 oltin qoidasi:\n1) Eng tepada «Yashil bayroq bosilganda» bloki bormi?\n2) Chizish kerak bo‘lsa «Qalamni tushir» harakatdan OLDIN turibdimi?\n3) «Psevdokod» tugmasini bosib algoritmingizni qadam-baqadam o‘qib chiqing — xato darhol ko‘rinadi!',
  },
  {
    keywords: ['psevdokod', 'python', 'javascript', 'matnli'],
    reply: 'Psevdokod — bloklaringizning haqiqiy matnli dasturlash tiliga (Python/JavaScript) o‘xshash ko‘rinishi. Studiyadagi «Psevdokod» tugmasini bossangiz, har bir ulagan blokingiz qanday kodga aylanishini jonli ko‘rasiz!',
  },
  {
    keywords: ['o‘yin', 'oyin', 'loyiha', 'g‘oya', 'goya', 'labirint'],
    reply: 'Qiziqarli mini-o‘yin g‘oyalari:\n1) **Xazina ovi:** Qahramonni to‘siqlardan olib o‘tib yulduzga yetkazing.\n2) **Svetofor animatsiyasi:** Kutish va rang o‘zgartirish bloklari bilan qizil → sariq → yashil signal yasang.\n3) **Ball yig‘uvchi:** Sikl va o‘zgaruvchi bilan har qadamda ball to‘plab, 10 ballda «G‘alaba!» chiqaring.',
  },
  {
    keywords: ['dars', 'reja', 'metodik', 'o‘qituvchi', 'baholash'],
    reply: '5–6-sinf uchun 45 daqiqalik samarali Scratch darsi tuzilmasi:\n• 5 daq — Kirish muammoli savol\n• 10 daq — Video darslik va asosiy bloklar namoyishi\n• 25 daq — QADAM Studiyasida cheklangan bloklar bilan amaliy topshiriq\n• 5 daq — Avtomatik baholash profili va eng yaxshi yechimlar tahlili.',
  },
  {
    keywords: ['chiziqli', 'algoritm'],
    reply: 'Algoritm — maqsadga erishish uchun aniq qadamlar ketma-ketligi. Chiziqli algoritmda esa barcha qadamlar yuqoridan pastga qarab birin-ketin, hech bir qadamni o‘tkazmasdan bajariladi.',
  },
  {
    keywords: ['xp', 'daraja', 'reyting', 'nishon', 'badge'],
    reply: 'QADAM platformasida har bir muvaffaqiyatli topshiriq (70%+), ko‘rilgan video darslik (+20 XP) va yutilgan o‘yin sizga XP beradi. Har 100 XP da darajangiz oshadi va maxsus yutuq nishonlari ochiladi!',
  },
];

export async function chatWithAi({ message, role, history = [] }) {
  const systemHint =
    role === 'TEACHER' || role === 'ADMIN'
      ? 'Sen 5–6-sinf informatika o‘qituvchisiga Scratch bo‘yicha dars rejasi, topshiriq va baholash g‘oyalari beruvchi o‘zbekcha AI metodistsan.'
      : 'Sen 5–6-sinf o‘quvchisiga Scratch va algoritmlashni tushunarli, do‘stona va o‘zbek tilida (lotin) o‘rgatuvchi AI ustozsan.';

  const historyText = Array.isArray(history)
    ? history
        .slice(-4)
        .map((m) => `${m.role === 'user' ? 'Foydalanuvchi' : 'AI'}: ${m.text}`)
        .join('\n')
    : '';

  const geminiReply = await callGemini(`${systemHint}\n${historyText ? `Oldingi suhbat:\n${historyText}\n` : ''}Yangi savol: ${message}`, 360);
  if (geminiReply) return { reply: geminiReply, source: 'gemini' };

  const lower = message.toLowerCase();
  for (const item of KNOWLEDGE_TOPICS) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return { reply: item.reply, source: 'local' };
    }
  }

  // Dynamic contextual fallback so even arbitrary questions get a varied, helpful response
  const words = message.trim().split(/\s+/).slice(0, 6).join(' ');
  return {
    reply: `«${words}» bo‘yicha yaxshi savol berdingiz! Keling, buni algoritmik qadamlarga bo‘lib ko‘ramiz:\n1) Avval dastur qaysi hodisadan boshlanishini tanlang («Yashil bayroq bosilganda»).\n2) Kerakli amallarni (Harakat, Ko‘rinish, Qalam yoki O‘zgaruvchi) ketma-ket ulang.\n3) Agar biror amal qaytarilsa — «takrorla» siklini, tanlov kerak bo‘lsa — «agar ... bo‘lsa» blokini qo‘shing.\n\nAniqroq yordam uchun qaysi blok yoki shaklni (masalan: kvadrat, yulduz, sikl, shart, o‘zgaruvchi, koordinata) tuzmoqchi ekaningizni yozing!`,
    source: 'local',
  };
}
