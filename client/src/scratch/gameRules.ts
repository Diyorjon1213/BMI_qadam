import { SpriteState } from './runtime';
import { StageOverlay } from '../components/StageCanvas';

export interface GameSubLevel {
  levelNo: number;
  name: string;
  description: string;
  hint: string;
  xp: number;
  startX: number;
  startY: number;
  allowedBlocks: string[];
  starterWorkspace?: any;
  overlay?: StageOverlay;
  checkWin: (finalState: SpriteState, workspaceJson: any) => { won: boolean; message: string };
}

export interface GameDef {
  id: 'maze' | 'debug' | 'draw' | 'cond' | 'counter';
  title: string;
  badge: string;
  summary: string;
  levels: GameSubLevel[];
}

export const GAMES_CATALOG: GameDef[] = [
  {
    id: 'maze',
    title: 'Xazina ovi (Labirint)',
    badge: 'Xazina Ovchisi',
    summary: 'Qahramonni to‘siqlardan olib o‘tib yulduzchaga (★) yetkazing.',
    levels: [
      {
        levelNo: 1,
        name: '1-daraja: To‘g‘ri yo‘l va burilish',
        description: '(-120, -60) nuqtadan (110, 70) dagi yashil yulduzga yetib boring.',
        hint: 'Avval o‘ngga ~230 qadam yuring, so‘ng chapga 90° burilib ~130 qadam yuring.',
        xp: 70,
        startX: -120,
        startY: -60,
        allowedBlocks: ['scratch_when_flag', 'scratch_move', 'scratch_turn_left', 'scratch_turn_right', 'scratch_repeat'],
        overlay: {
          goal: { x: 110, y: 70, radius: 28 },
          obstacles: [{ x: -20, y: 55, w: 90, h: 70 }],
        },
        checkWin: (s) => {
          const dist = Math.hypot(s.x - 110, s.y - 70);
          return dist <= 34
            ? { won: true, message: 'Barakalla! 1-daraja xazinasiga yetib bordingiz!' }
            : { won: false, message: `Marragacha ${Math.round(dist)} piksel qoldi. Qadamlarni moslang.` };
        },
      },
      {
        levelNo: 2,
        name: '2-daraja: Zina marshruti (Sikl)',
        description: '(-140, -90) nuqtadan (100, 90) dagi yulduzga zina usulida yetib boring.',
        hint: '«3 marta takrorla» ichida: 80 qadam yur, chapga 90°, 60 qadam yur, o‘ngga 90°.',
        xp: 100,
        startX: -140,
        startY: -90,
        allowedBlocks: ['scratch_when_flag', 'scratch_move', 'scratch_turn_left', 'scratch_turn_right', 'scratch_repeat'],
        overlay: {
          goal: { x: 100, y: 90, radius: 30 },
          obstacles: [
            { x: -10, y: -90, w: 120, h: 35 },
            { x: -80, y: 80, w: 90, h: 40 },
          ],
        },
        checkWin: (s) => {
          const dist = Math.hypot(s.x - 100, s.y - 90);
          return dist <= 36
            ? { won: true, message: 'Ajoyib! Zina algoritmi bilan 2-darajani yengdingiz!' }
            : { won: false, message: `Yulduzgacha ${Math.round(dist)} piksel qoldi. Sikl ichida zina qadamlarini sinang.` };
        },
      },
    ],
  },
  {
    id: 'debug',
    title: 'Xatoni top (Debug)',
    badge: 'Xato Ovchisi',
    summary: 'Buzilgan Scratch skriptlardagi mantiqiy xatolarni topib tuzating.',
    levels: [
      {
        levelNo: 1,
        name: '1-daraja: Buzilgan kvadrat',
        description: 'Kvadrat chizish skriptidagi 2 ta xatoni (qalam va burchak) tuzating.',
        hint: '«Qalamni tushir» blokini qo‘shing va burilishni 90° qiling.',
        xp: 80,
        startX: -45,
        startY: 45,
        allowedBlocks: ['scratch_when_flag', 'scratch_pen_down', 'scratch_pen_color', 'scratch_repeat', 'scratch_move', 'scratch_turn_right'],
        starterWorkspace: {
          blocks: {
            languageVersion: 0,
            blocks: [
              {
                type: 'scratch_when_flag',
                x: 30,
                y: 30,
                next: {
                  block: {
                    type: 'scratch_repeat',
                    fields: { TIMES: 4 },
                    inputs: {
                      DO: {
                        block: {
                          type: 'scratch_move',
                          fields: { STEPS: 90 },
                          next: { block: { type: 'scratch_turn_right', fields: { DEG: 45 } } },
                        },
                      },
                    },
                  },
                },
              },
            ],
          },
        },
        checkWin: (s) => {
          if (s.segments.length >= 4 && Math.hypot(s.x - -45, s.y - 45) < 12) {
            return { won: true, message: 'Zo‘r! Kvadrat xatolarini to‘liq tuzatdingiz!' };
          }
          if (s.segments.length === 0) return { won: false, message: '«Qalamni tushir» blokini qo‘shing.' };
          return { won: false, message: 'Kvadrat yopilmadi — burchak 90° bo‘lishi kerak.' };
        },
      },
      {
        levelNo: 2,
        name: '2-daraja: Uchburchak burchagi',
        description: 'Uchburchak chizishda takrorlash soni va burchak xato berilgan — tuzating!',
        hint: '3 marta takrorla va 120° buril.',
        xp: 95,
        startX: -50,
        startY: -30,
        allowedBlocks: ['scratch_when_flag', 'scratch_pen_down', 'scratch_repeat', 'scratch_move', 'scratch_turn_left'],
        starterWorkspace: {
          blocks: {
            languageVersion: 0,
            blocks: [
              {
                type: 'scratch_when_flag',
                x: 30,
                y: 30,
                next: {
                  block: {
                    type: 'scratch_pen_down',
                    next: {
                      block: {
                        type: 'scratch_repeat',
                        fields: { TIMES: 4 },
                        inputs: {
                          DO: {
                            block: {
                              type: 'scratch_move',
                              fields: { STEPS: 100 },
                              next: { block: { type: 'scratch_turn_left', fields: { DEG: 60 } } },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            ],
          },
        },
        checkWin: (s) => {
          if (s.segments.length === 3 && Math.hypot(s.x - -50, s.y - -30) < 15) {
            return { won: true, message: 'A’lo! Teng tomonli uchburchak xatosini topdingiz!' };
          }
          return { won: false, message: 'Uchburchak uchun 3 ta tomon va 120° tashqi burchak kerak.' };
        },
      },
    ],
  },
  {
    id: 'draw',
    title: 'Naqsh ustasi (Qalam)',
    badge: 'Naqsh Ustasi',
    summary: 'Sikl va burchaklar yordamida geometrik yulduz va naqshlar chizing.',
    levels: [
      {
        levelNo: 1,
        name: '1-daraja: 5 qirrali yulduz',
        description: 'Sikl yordamida kamida 5 ta chiziqdan iborat yulduz chizing (144°).',
        hint: '«Qalamni tushir» + «5 marta takrorla» ichida 110 qadam yur va 144° buril.',
        xp: 90,
        startX: -55,
        startY: 20,
        allowedBlocks: ['scratch_when_flag', 'scratch_pen_down', 'scratch_pen_color', 'scratch_repeat', 'scratch_move', 'scratch_turn_right'],
        checkWin: (s) =>
          s.segments.length >= 5
            ? { won: true, message: `Ajoyib yulduz! ${s.segments.length} ta chiziq chizildi.` }
            : { won: false, message: 'Kamida 5 ta chiziq chizish uchun sikl va qalamdan foydalaning.' },
      },
      {
        levelNo: 2,
        name: '2-daraja: Oltiburchakli gul naqshi',
        description: 'Kamida 12 ta chiziqdan iborat murakkab geometrik naqsh chizing.',
        hint: 'Ichma-ich sikl ishlating: masalan 4 marta (3 marta uchburchak + 90° buril).',
        xp: 120,
        startX: 0,
        startY: 0,
        allowedBlocks: ['scratch_when_flag', 'scratch_pen_down', 'scratch_pen_color', 'scratch_repeat', 'scratch_move', 'scratch_turn_right', 'scratch_turn_left'],
        checkWin: (s) =>
          s.segments.length >= 12
            ? { won: true, message: `Haqiqiy san’at! ${s.segments.length} ta chiziqli naqsh yaratildi.` }
            : { won: false, message: `Hozir ${s.segments.length} ta chiziq bor. Kamida 12 ta chiziqli naqsh chizing.` },
      },
    ],
  },
  {
    id: 'cond',
    title: 'Shartli qal’a (Agar–Aks holda)',
    badge: 'Mantiq Ustasi',
    summary: 'Shart bloklari yordamida o‘zgaruvchi qiymatini tekshirib to‘g‘ri qaror qabul qiling.',
    levels: [
      {
        levelNo: 1,
        name: '1-daraja: Darvoza paroli',
        description: '«ball» ni 10 ga o‘rnating va «agar ball > 5 bo‘lsa» qahramon «Ochildi!» deb aytsin.',
        hint: '«ball ni 10 ga o‘rnat» -> «agar ball > 5» -> «Ochildi!» deb ayt.',
        xp: 90,
        startX: 0,
        startY: 0,
        allowedBlocks: ['scratch_when_flag', 'scratch_set_var', 'scratch_get_var', 'scratch_if', 'scratch_compare', 'scratch_number', 'scratch_say'],
        checkWin: (s) =>
          s.variables.ball > 5 && s.speech.trim().length > 0
            ? { won: true, message: 'Darvoza ochildi! Shartli algoritm to‘g‘ri ishladi!' }
            : { won: false, message: '«ball» > 5 bo‘lishi va shart ichida xabar aytilishi kerak.' },
      },
      {
        levelNo: 2,
        name: '2-daraja: Ikki yo‘lli tanlov',
        description: '«ball» ni 8 ga o‘rnating, «agar / aks holda» bilan rangni o‘zgartiring va 60 qadam yuring.',
        hint: '«agar ball > 5 bo‘lsa» ichida rangni o‘zgartirib 60 qadam yuring.',
        xp: 110,
        startX: -60,
        startY: 0,
        allowedBlocks: ['scratch_when_flag', 'scratch_set_var', 'scratch_get_var', 'scratch_if_else', 'scratch_compare', 'scratch_number', 'scratch_set_color', 'scratch_move', 'scratch_say'],
        checkWin: (s) =>
          s.variables.ball >= 8 && Math.abs(s.x - -60) >= 40
            ? { won: true, message: 'Barakalla! Ikki yo‘lli shartni muvaffaqiyatli bajardingiz!' }
            : { won: false, message: '«ball» kamida 8 bo‘lsin va qahramon oldinga siljisin.' },
      },
    ],
  },
  {
    id: 'counter',
    title: 'Hisoblagich va Hodisa',
    badge: 'Hisob Ustasi',
    summary: 'O‘zgaruvchilar va sikllar yordamida tezkor ball hisoblagich dasturini yig‘ing.',
    levels: [
      {
        levelNo: 1,
        name: '1-daraja: 10 ball yig‘ish',
        description: '«ball» ni 0 dan boshlab sikl yordamida aniq 10 ga yetkazing.',
        hint: '«ball ni 0 ga o‘rnat» -> «5 marta takrorla» -> «ball ni 2 ga o‘zgartir».',
        xp: 85,
        startX: 0,
        startY: 0,
        allowedBlocks: ['scratch_when_flag', 'scratch_set_var', 'scratch_change_var', 'scratch_repeat', 'scratch_move'],
        checkWin: (s) =>
          s.variables.ball === 10
            ? { won: true, message: 'Aniq 10 ball! Hisoblagich mukammal ishladi!' }
            : { won: false, message: `Hozir ball = ${s.variables.ball}. Uni aniq 10 ga yetkazing.` },
      },
      {
        levelNo: 2,
        name: '2-daraja: Harakat + Hisob + G‘alaba',
        description: 'Sikl ichida 20 qadam yurib «ball» ni 5 ga yetkazing va oxirida xabar ayting.',
        hint: '«5 marta takrorla» ichida «20 qadam yur» va «ball ni 1 ga o‘zgartir», sikldan keyin «G‘alaba!» deb ayting.',
        xp: 120,
        startX: -80,
        startY: 0,
        allowedBlocks: ['scratch_when_flag', 'scratch_set_var', 'scratch_change_var', 'scratch_repeat', 'scratch_move', 'scratch_say'],
        checkWin: (s) =>
          s.variables.ball >= 5 && s.speech.trim().length > 0 && Math.abs(s.x - -80) >= 60
            ? { won: true, message: 'A’lo! Harakat, hisoblagich va xabar uyg‘unlashdi!' }
            : { won: false, message: 'Ball >= 5, qahramon siljigan va yakuniy xabar aytilgan bo‘lishi kerak.' },
      },
    ],
  },
];
