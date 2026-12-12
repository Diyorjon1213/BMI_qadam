# QADAM Studio — Scratch Interaktiv Ta’lim Platformasi

**QADAM Studio** — umumiy o‘rta ta’lim maktablarining **5–6-sinf** o‘quvchilariga algoritmlash va dasturlash asoslarini Scratch 3.0 bloklari yordamida o‘rgatuvchi o‘zbek tilidagi interaktiv veb-platforma (Bitiruv malakaviy ishi loyihasi).

- **Jonli demo:** https://qadam-scratch-platform.onrender.com/
- **Texnik hujjat (BMI uchun):** [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- **Xavfsizlik hisoboti:** [SECURITY.md](./SECURITY.md)

> **Bepul hosting cheklovi (Render Free):** 15 daqiqa harakatsizlikdan so‘ng server uyquga ketadi. Keyingi ilk kirishda **«Server uyg‘onmoqda, 30–60 soniya kuting...»** ekrani ko‘rinadi va ulanish avtomatik tiklanadi.

---

## Asosiy imkoniyatlar
- **O‘zbekcha Scratch 3.0 blok muharriri:** Google `blockly` (`zelos` rendereri), topshiriqqa qarab bloklarni cheklash, jonli **HTML5 Canvas sahna (VM)** va real-vaqtda **matnli psevdokod** generatsiyasi.
- **6 ta o‘quv moduli (18 ta topshiriq):** Chiziqli algoritmlar, Sikllar, Shartlar (Agar/Aks holda), O‘zgaruvchilar, Hodisalar va Yakuniy mini-loyiha.
- **5 ta ko‘p darajali interaktiv o‘yin:** Xazina ovi (Labirint), Xatoni top (Debug), Naqsh ustasi, Shartli qal’a va Hisoblagich.
- **Video darslar kutubxonasi:** Mualliflik ko‘rsatilgan YouTube darsliklar + o‘qituvchi/admin uchun **«Original dars»** qo‘shish imkoniyati.
- **Gibrid AI Ustoz / Metodist:** Gemini API + internet/kalit bo‘lmaganda oflayn Sokratik tahlilchi.
- **3 ta alohida rol interfeysi:** O‘quvchi kabineti, O‘qituvchi ish stoli (guruhlar + jonli chat + baholash) va Administrator konsoli (audit jurnali).
- **BMI 3-bob samaradorlik moduli:** Kirish (Pre-test) va Yakuniy (Post-test) testlar, Likert (1–5) so‘rovnoma, o‘sish foizi tahlili va Excel uchun **UTF-8 BOM CSV** (to‘liq va anonimlashtirilgan) eksport.

---

## Arxitektura

```mermaid
flowchart LR
  U[Brauzer: React + Blockly + Canvas VM] -->|HTTPS / REST + JWT| API[Express API + Helmet + RateLimit + Zod]
  API --> EVAL[Statik/Dinamik Baholash Dvigateli]
  API --> AI[Gibrid AI: Gemini API / Oflayn Sokratik]
  API --> ORM[Prisma ORM]
  ORM --> DB[(PostgreSQL)]
```

## Skrinshotlar
Skrinshotlarni `docs/screenshots/` papkasiga joylashtiring:
- `docs/screenshots/login.png` — Kirish sahifasi
- `docs/screenshots/studio.png` — Scratch blok muharriri va Jonli sahna
- `docs/screenshots/teacher.png` — O‘qituvchi tahlil va Pre/Post samaradorlik paneli
- `docs/screenshots/admin.png` — Administrator konsoli

---

## Texnologiyalar
- **Frontend:** React 18, TypeScript, Vite, Blockly (`zelos`), HTML5 Canvas, Lucide Icons
- **Backend:** Node.js, Express 4, TypeScript, Prisma ORM, Zod, Helmet, express-rate-limit, bcryptjs, JWT
- **Ma’lumotlar bazasi:** PostgreSQL (Render Managed Postgres)
- **Testlash:** Vitest, Supertest

---

## Muhit o‘zgaruvchilari (`server/.env`)

| O‘zgaruvchi | Majburiylik | Tavsifi |
|---|---|---|
| `DATABASE_URL` | Majburiy | PostgreSQL ulanish satri (`postgresql://...`) |
| `JWT_SECRET` | Majburiy | Kamida 32 belgili tasodifiy maxfiy kalit |
| `ADMIN_PASSWORD` | Majburiy (seed) | Administrator (`admin`) boshlang‘ich paroli |
| `DEMO_USER_PASSWORD` | Ixtiyoriy | Demo o‘quvchi/o‘qituvchi hisoblar paroli |
| `ENABLE_DEMO_LOGIN` | Ixtiyoriy | `true` bo‘lsa demo tugmalar ko‘rinadi (prod’da `false`) |
| `CORS_ORIGIN` | Majburiy (prod) | Ruxsat etilgan frontend domen(lar)i (vergul bilan) |
| `TARGET_GRADE` | Ixtiyoriy | Maqsadli sinf darajasi (default: `5–6-sinf`) |
| `GEMINI_API_KEY` | Ixtiyoriy | Google Gemini API kaliti (bo‘lmasa oflayn AI ishlaydi) |

---

## Lokal ishga tushirish

```bash
# 1. Backend
cd server
cp .env.example .env   # .env faylini to'ldiring
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run dev

# 2. Frontend (yangi terminalda)
cd client
npm install
npm run dev

# 3. Avtomatik testlar
cd server
npm test
```

## Litsenziya
MIT License © 2026 Diyorjon Muxiddinov (QADAM Studio)
