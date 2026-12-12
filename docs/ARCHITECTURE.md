# QADAM Studio — Texnik Arxitektura va BMI Hujjati

Ushbu hujjat Bitiruv malakaviy ishi (II va III boblar) uchun tizim arxitekturasi, ma’lumotlar bazasi ER-diagrammasi, API endpointlar ro‘yxati va foydalanuvchi rollarini tavsiflaydi.

---

## 1. Tizimning qatlamli arxitekturasi

```mermaid
flowchart TB
  subgraph Client["Mijoz qatlami (React 18 + Vite + TypeScript)"]
    UI[Rolga mos UI: O'quvchi / O'qituvchi / Admin]
    BL[Blockly Zelos Scratch 3.0 Muharriri]
    VM[HTML5 Canvas Stage + Psevdokod Generator]
  end

  subgraph Gateway["Xavfsizlik va Shlyuz qatlami (Express)"]
    H[Helmet + CORS + RateLimit]
    Z[Zod Validatsiya + JWT Auth + IDOR Guard]
  end

  subgraph Logic["Biznes-mantiq qatlami"]
    EV[Statik/Dinamik Baholash Dvigateli]
    AI[Gibrid AI: Gemini API + Oflayn Sokratik]
    AN[BMI Samaradorlik Analitikasi + CSV BOM]
  end

  subgraph Data["Ma'lumotlar qatlami"]
    PR[Prisma ORM]
    PG[(PostgreSQL)]
  end

  Client --> Gateway --> Logic --> PR --> PG
```

---

## 2. Ma’lumotlar bazasi ER-diagrammasi

```mermaid
erDiagram
  User ||--o{ Class : teaches
  User ||--o{ ClassMember : joins
  Class ||--o{ ClassMember : has
  Class ||--o{ GroupMessage : contains
  User ||--o{ GroupMessage : sends
  Module ||--o{ Lesson : contains
  Lesson ||--o{ Task : has
  Task ||--o{ Submission : receives
  User ||--o{ Submission : submits
  Submission ||--o| Assessment : evaluated_by
  User ||--o{ TestAttempt : takes
  User ||--o{ SurveyResponse : answers
  User ||--o{ ActivityLog : logs
```

---

## 3. Foydalanuvchi rollari va Use-Case’lar

| Rol | Asosiy vakolatlar (Use-Case’lar) |
|---|---|
| **O‘quvchi (`STUDENT`)** | 6 modul (18 topshiriq) ni bajarish, Scratch bloklarini ishga tushirish, psevdokod ko‘rish, 5 ta o‘yinni o‘ynash, video darslarni ko‘rish, Pre/Post test va Likert so‘rovnomasini topshirish, Sinf chatida yozish, AI Ustoz bilan suhbatlashish, Reyting va Profilni boshqarish. |
| **O‘qituvchi (`TEACHER`)** | O‘z guruhlarini yaratish va o‘quvchilarni qo‘shish/chiqarish, Guruh chatida muhim e’lonlar yuborish, o‘z o‘quvchilarining topshirgan ishlarini ko‘rish va qo‘lda baholash, «Original dars» videosi qo‘shish, Pre/Post test savollari yaratish, samaradorlik analitikasini ko‘rish va CSV (oddiy/anonim) eksport qilish. |
| **Administrator (`ADMIN`)** | Barcha foydalanuvchilarni yaratish, rolini o‘zgartirish va bloklash/faollashtirish, barcha guruhlarni nazorat qilish, xavfsizlik Audit jurnalini ko‘rish, demo (seed) ma’lumotlarni tozalash. |

---

## 4. Asosiy REST API Endpointlar

| Metod | Yo‘l | Rol | Vazifasi |
|---|---|---|---|
| `GET` | `/api/health` | Ochiq | Server holati, `aiMode`, `demoLoginEnabled`, `targetGrade` |
| `POST` | `/api/auth/login` | Ochiq | Login + bcrypt tekshiruv + JWT berish (rate-limited) |
| `POST` | `/api/auth/register` | Ochiq | Yangi o‘quvchi ro‘yxatdan o‘tishi (`zod` validatsiya) |
| `GET/PATCH` | `/api/profile` | Auth | Profil statistikasi, bio va parolni yangilash |
| `GET` | `/api/modules` | Auth | 6 ta modul, darslar va topshiriqlar ro‘yxati |
| `POST` | `/api/tasks/:id/submit` | Auth | Topshiriqni statik/dinamik avtomatik baholash + XP |
| `GET/POST` | `/api/videos` | Auth / Staff | Video kutubxona (mualliflik + Original dars qo‘shish) |
| `GET/POST` | `/api/classes` | Auth / Staff | Guruhlarni ko‘rish va yangi guruh yaratish |
| `GET/POST` | `/api/classes/:id/messages` | A’zo / Ustoz | IDOR bilan himoyalangan guruh chati |
| `POST` | `/api/ai/advice`, `/api/ai/chat` | Auth | Gibrid AI Ustoz / Metodist (rate-limited) |
| `GET/POST` | `/api/assessments/questions`, `/submit` | Auth / Staff | BMI 3-bob: Kirish (Pre) va Yakuniy (Post) testlar |
| `POST` | `/api/survey` | Auth | Likert (1–5) so‘rovnoma javobini saqlash |
| `GET` | `/api/analytics/effectiveness` | Teacher / Admin | Pre/Post o‘sish foizi, Likert, qiyin topshiriqlar |
| `GET` | `/api/analytics/export.csv` | Teacher / Admin | UTF-8 BOM CSV (to‘liq va anonimlashtirilgan) |
| `GET/POST/PATCH` | `/api/admin/*` | Admin | Foydalanuvchilar, audit jurnali, demo tozalash |
