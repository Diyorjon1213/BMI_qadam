import { AlgorithmicProfile, EvalRule } from './evaluator';

interface AiAdviceInput {
  taskTitle: string;
  taskStatement: string;
  pseudocode: string;
  profile: AlgorithmicProfile;
  rules: EvalRule[];
  userQuestion?: string;
  attempt: number;
}

export async function generateAiAdvice(input: AiAdviceInput): Promise<{
  source: 'gemini' | 'local';
  message: string;
  nextStep: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (apiKey) {
    try {
      const prompt = `Sen maktab o'quvchilariga Scratch blokli dasturlashni o'rgatuvchi mehribon va aqlli ustoz AI yordamchisan (Vygotskiyning yaqin rivojlanish zonasi tamoyili asosida).
MUHIM QOIDA: Tayyor yechimni to'g'ridan-to'g'ri aytib qo'yma! O'quvchini o'ylashga undaydigan qisqa, do'stona, o'zbek tilida (lotin yozuvida) 2-3 jumlalik yo'naltiruvchi maslahat ber.

Topshiriq: ${input.taskTitle}
Sharti: ${input.taskStatement}
O'quvchining hozirgi psevdokodi:
${input.pseudocode || '(Hali bloklar qo‘yilmagan)'}
Urinish raqami: ${input.attempt}
${input.userQuestion ? `O'quvchining savoli: ${input.userQuestion}` : ''}

Javobni oddiy matn ko'rinishida, 2-3 qisqa jumla qilib yoz.`;

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.6, maxOutputTokens: 220 },
          }),
        }
      );

      if (resp.ok) {
        const data: any = await resp.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return {
            source: 'gemini',
            message: text,
            nextStep: 'Bloklarni o‘zgartirib, yashil bayroqchani bosing va natijani kuzating.',
          };
        }
      }
    } catch {
      // Fallback to local pedagogical advisor
    }
  }

  // Aqlli mahalliy Sokratik tahlilchi (internet yoki API kalit bo'lmasa ham 100% ishlaydi)
  const p = input.profile;
  const q = (input.userQuestion || '').toLowerCase();

  if (q.includes('sikl') || q.includes('takror')) {
    return {
      source: 'local',
      message:
        'Sikl — bir xil harakatni qayta-qayta yozmasdan, qisqa va chiroyli bajarish usuli. «Boshqaruv» bo‘limidan «... marta takrorla» blokini olib, ichiga takrorlanadigan bloklarni joylab ko‘ring!',
      nextStep: 'Takrorlanish sonini topshiriq shartiga moslab sozlang.',
    };
  }

  if (q.includes('shart') || q.includes('agar')) {
    return {
      source: 'local',
      message:
        'Shartli blok («agar ... bo‘lsa») dasturga qaror qabul qilish imkonini beradi. Avval qaysi holat tekshirilishini o‘ylab ko‘ring va unga mos mantiqiy blokni shart uyasiga qo‘ying.',
      nextStep: '«Boshqaruv» va «Operatorlar» kategoriyalarini birgalikda sinab ko‘ring.',
    };
  }

  if (p.blockCount === 0) {
    return {
      source: 'local',
      message:
        'Boshlash uchun har doim eng muhim qadam — dasturni ishga tushiruvchi hodisa blokini qo‘yish! Chap paneldagi «Hodisalar» bo‘limidan «Yashil bayroq bosilganda» blokini ish maydoniga tortib keling.',
      nextStep: 'Keyin uning ostiga birinchi harakat yoki gapirish blokini ulang.',
    };
  }

  if (p.events.length === 0) {
    return {
      source: 'local',
      message:
        'Siz bloklarni joylabsiz, lekin dastur qachon boshlanishini bilmayapti. Skriptingizning eng yuqorisiga «Yashil bayroq bosilganda» blokini ulab qo‘ysangiz, sahnada darhol ishga tushadi!',
      nextStep: '«Hodisalar» kategoriyasini oching.',
    };
  }

  const missingLoop = input.rules.some((r) => r.kind === 'requires' && r.feature === 'loops') && !p.loops;
  if (missingLoop) {
    return {
      source: 'local',
      message:
        input.attempt >= 2
          ? 'Yaxshi harakat! Hozir bir xil buyruqlarni alohida yozish o‘rniga «Boshqaruv» bo‘limidagi «... marta takrorla» blokidan foydalaning va harakat bloklarini uning ichiga joylang.'
          : 'Qarang, qaysi harakatlar bir necha marta qaytarilmoqda? Ularni bitta takrorlash (sikl) bloki ichiga yig‘sa bo‘ladimi?',
      nextStep: '«Boshqaruv» bo‘limidan takrorlash blokini sinab ko‘ring.',
    };
  }

  const missingCond = input.rules.some((r) => r.kind === 'requires' && r.feature === 'conditionals') && !p.conditionals;
  if (missingCond) {
    return {
      source: 'local',
      message:
        'Bu topshiriqda dastur vaziyatga qarab turlicha yo‘l tutishi kerak. «Boshqaruv» bo‘limidan «agar ... bo‘lsa» blokini qo‘shib, qaysi shartni tekshirish kerakligini o‘ylab ko‘ring.',
      nextStep: 'Shart uyasiga «Operatorlar» yoki «Sezish» blokini joylang.',
    };
  }

  const missingPen = input.rules.some((r) => r.kind === 'requires' && r.feature === 'pen') && !p.pen;
  if (missingPen) {
    return {
      source: 'local',
      message:
        'Sprayt yurmoqda, lekin ortidan iz qoldirmayapti! Chizishni boshlash uchun harakatdan oldin «Qalamni tushir» blokini qo‘yishni unutmang.',
      nextStep: '«Qalam» bo‘limidan «Qalamni tushir» blokini skript boshiga qo‘shing.',
    };
  }

  const missingVar = input.rules.some((r) => r.kind === 'requires' && r.feature === 'variables') && !p.variables;
  if (missingVar) {
    return {
      source: 'local',
      message:
        'Qiymatni eslab qolish va o‘zgartirish uchun o‘zgaruvchi kerak bo‘ladi. «O‘zgaruvchilar» bo‘limidan «qiymatni o‘rnat» yoki «qiymatni o‘zgartir» blokini qo‘llab ko‘ring.',
      nextStep: 'O‘zgaruvchi qiymatini sahnada ko‘rib turing.',
    };
  }

  return {
    source: 'local',
    message:
      'Juda yaxshi ketayapsiz! Hozirgi skriptingizda ' +
      p.blockCount +
      ' ta blok bor. «Ishga tushirish» tugmasini bosib sahnadagi natijani topshiriq sharti bilan solishtiring — barcha mezonlar bajarilganiga ishonch hosil qiling.',
    nextStep: 'Tayyor bo‘lgach, «Tekshirishga yuborish» tugmasini bosing.',
  };
}
