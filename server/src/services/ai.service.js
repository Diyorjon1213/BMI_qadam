import { prisma } from '../config/prisma.js';
import { analyzeWorkspace } from './evaluator.service.js';

async function callGemini(prompt, maxOutputTokens = 250) {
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
          generationConfig: { temperature: 0.6, maxOutputTokens },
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
  const prompt = `Sen maktab o'quvchilariga Scratch blokli dasturlashni o'rgatuvchi mehribon va aqlli ustoz AI yordamchisan (Vygotskiyning yaqin rivojlanish zonasi tamoyili asosida).
MUHIM QOIDA: Tayyor yechimni to'g'ridan-to'g'ri aytib qo'yma! O'quvchini o'ylashga undaydigan qisqa, do'stona, o'zbek tilida (lotin) 2-3 jumlalik yo'naltiruvchi maslahat ber.
Topshiriq: ${taskTitle}
Sharti: ${taskStatement}
Psevdokod: ${pseudocode || '(Hali bloklar qo‘yilmagan)'}
Urinish: ${attempt}
${userQuestion ? `Savol: ${userQuestion}` : ''}`;

  const geminiText = await callGemini(prompt, 220);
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
      message: 'Sikl — bir xil harakatni qayta-qayta yozmasdan, qisqa va chiroyli bajarish usuli. «Boshqaruv» bo‘limidan «... marta takrorla» blokini sinab ko‘ring!',
      nextStep: 'Takrorlanish sonini topshiriq shartiga moslab sozlang.',
    };
  }
  if (p.blockCount === 0) {
    return {
      source: 'local',
      message: 'Boshlash uchun «Hodisalar» bo‘limidan «Yashil bayroq bosilganda» blokini ish maydoniga tortib keling.',
      nextStep: 'Keyin uning ostiga birinchi harakat yoki gapirish blokini ulang.',
    };
  }
  if (p.events.length === 0) {
    return {
      source: 'local',
      message: 'Bloklar joylangan, lekin skript qachon boshlanishi belgilanmagan. Eng yuqoriga «Yashil bayroq bosilganda» blokini ulang!',
      nextStep: '«Hodisalar» kategoriyasini oching.',
    };
  }
  if (rules.some((r) => r.kind === 'requires' && r.feature === 'loops') && !p.loops) {
    return {
      source: 'local',
      message: attempt >= 2
        ? '«Boshqaruv» bo‘limidagi «... marta takrorla» blokidan foydalaning va takrorlanadigan harakatlarni uning ichiga joylang.'
        : 'Qaysi harakatlar bir necha marta qaytarilmoqda? Ularni bitta sikl bloki ichiga yig‘sa bo‘ladimi?',
      nextStep: '«Boshqaruv» bo‘limidan takrorlash blokini sinab ko‘ring.',
    };
  }
  if (rules.some((r) => r.kind === 'requires' && r.feature === 'conditionals') && !p.conditionals) {
    return {
      source: 'local',
      message: 'Bu topshiriqda qaror qabul qilish kerak. «Boshqaruv» bo‘limidan «agar ... bo‘lsa» blokini qo‘shib ko‘ring.',
      nextStep: 'Shart uyasiga «Operatorlar» blokini joylang.',
    };
  }
  if (rules.some((r) => r.kind === 'requires' && r.feature === 'pen') && !p.pen) {
    return {
      source: 'local',
      message: 'Sprayt yurmoqda, lekin iz qoldirmayapti! Harakatdan oldin «Qalamni tushir» blokini qo‘shing.',
      nextStep: '«Qalam» kategoriyasidan «Qalamni tushir» blokini oling.',
    };
  }

  return {
    source: 'local',
    message: `Juda yaxshi ketayapsiz! Hozir skriptingizda ${p.blockCount} ta blok bor. «Ishga tushirish» tugmasini bosib sahnadagi natijani tekshiring.`,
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

export async function chatWithAi({ message, role }) {
  const systemHint =
    role === 'TEACHER' || role === 'ADMIN'
      ? 'Sen informatika o‘qituvchisiga Scratch bo‘yicha dars rejasi, topshiriq va baholash g‘oyalari beruvchi o‘zbekcha AI metodistsan.'
      : 'Sen 5–6-sinf o‘quvchisiga Scratch va algoritmlashni tushunarli, do‘stona va o‘zbek tilida (lotin) o‘rgatuvchi AI ustozsan.';

  const geminiReply = await callGemini(`${systemHint}\n\nSavol: ${message}`, 350);
  if (geminiReply) return { reply: geminiReply, source: 'gemini' };

  const lower = message.toLowerCase();
  let reply = 'Ajoyib savol! Algoritmlashda murakkab vazifani kichik qadamlarga (dekompozitsiya) bo‘lish eng muhim qoida. Qaysi Scratch bloki bo‘yicha aniqroq yordam kerak?';

  if (lower.includes('sikl') || lower.includes('takror')) {
    reply = 'Sikl bir xil harakatlarni qisqa yozish uchun kerak. Masalan, kvadrat chizish uchun «4 marta takrorla» ichiga «90 qadam yur» va «90° o‘ngga buril» bloklarini joylang!';
  } else if (lower.includes('shart') || lower.includes('agar')) {
    reply = 'Tarmoqlanuvchi algoritmda «agar ... bo‘lsa» bloki ishlatiladi. Masalan: agar «ball > 10» bo‘lsa — «G‘alaba!» deb ayt, aks holda — «Yana urinib ko‘r».';
  } else if (lower.includes('o‘zgaruvchi') || lower.includes('ozgaruvchi') || lower.includes('ball')) {
    reply = 'O‘zgaruvchi — dastur davomida o‘zgaradigan qiymatni (ball, qadam) saqlaydigan quti. Dastur boshida «ball ni 0 ga o‘rnat» qilib, har yutuqda +1 oshiring.';
  } else if (lower.includes('dars') || lower.includes('reja') || lower.includes('topshiriq')) {
    reply = '45 daqiqalik dars rejasi: 5 daq — muammoli savol, 10 daq — video darslik, 25 daq — QADAM Studiyasida amaliy topshiriq, 5 daq — avtomatik baholash tahlili.';
  } else if (lower.includes('o‘yin') || lower.includes('oyin') || lower.includes('loyiha')) {
    reply = 'O‘yin g‘oyasi: «Xazina yig‘uvchi» — o‘q tugmalari bilan qahramonni yuriting, yulduzchaga tekkanda «ball» ni +1 qiling va 5 ballda g‘alaba xabarini chiqaring!';
  }
  return { reply, source: 'local' };
}
