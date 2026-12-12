# Xavfsizlik siyosati va Audit hisoboti (SECURITY.md)

Ushbu hujjat **QADAM Studio** platformasida amalga oshirilgan xavfsizlik choralari (OWASP Top 10:2021 asosida) va keyingi bosqich tavsiyalarini tavsiflaydi.

## 1. Amalga oshirilgan himoya choralari

| Yo‘nalish | Amalga oshirilgan yechim |
|---|---|
| **Parollar xavfsizligi** | Barcha foydalanuvchi parollari `bcryptjs` (salt rounds = 10) bilan xeshlanadi. Kod bazasida va `README.md` da ochiq parollar mavjud emas. Admin paroli faqat `ADMIN_PASSWORD` muhit o‘zgaruvchisidan olinadi. |
| **Demo kirish nazorati** | Tezkor demo kirish tugmalari faqat `ENABLE_DEMO_LOGIN=true` bo‘lganda faollashadi va production muhitida sukut bo‘yicha **o‘chiq (`false`)**. Admin hisobi uchun tezkor demo tugmasi butunlay olib tashlangan. |
| **Autentifikatsiya (JWT)** | `JWT_SECRET` production muhitida majburiy (kamida 16 belgi; bo‘lmasa server ishga tushmaydi). Token amal qilish muddati `24h` ga cheklangan. |
| **Avtorizatsiya va IDOR himoyasi** | Har bir himoyalangan endpointda `requireAuth` va `requireRole` tekshiruvi mavjud. Sinf xabarlari (`GET/POST /api/classes/:classId/messages`) faqat o‘sha sinf a’zosi, o‘qituvchisi yoki admin uchun ochiq. A’zolarni boshqarish va baholarni tahrirlashda o‘qituvchining o‘z sinfiga egaligi (`teacherId === userId`) serverda tekshiriladi. |
| **Kiritish validatsiyasi** | Barcha kiruvchi JSON ma’lumotlar `zod` sxemalari orqali tekshiriladi; Prisma ORM barcha SQL so‘rovlarni avtomatik parametrlaydi (SQL Injection oldi olingan). |
| **HTTP xavfsizlik sarlavhalari va CORS** | `helmet` middleware ulandi; `CORS` faqat `CORS_ORIGIN` muhit o‘zgaruvchisida ko‘rsatilgan domenlarga cheklangan. |
| **So‘rovlar chastotasini cheklash (Rate Limiting)** | `express-rate-limit`: Login/Register uchun 15 daqiqada 20 ta urinish (Brute-force himoyasi); AI endpointlari uchun 1 daqiqada 20 ta so‘rov; umumiy API uchun 15 daqiqada 400 ta so‘rov. |
| **API kalitlar maxfiyligi** | `GEMINI_API_KEY` faqat backend serverda ishlatiladi, frontend bundle’ga tushmaydi. Git tarixi tekshirildi — `.env` va API kalitlar git tarixiga tushmagan. |
| **Audit jurnali** | Kirish, profil o‘zgartirish, topshiriq yuborish, guruh yaratish va admin amallari `ActivityLog` jadvalida qayd etiladi. |

## 2. Qolgan tavsiyalar (Keng joriy etish uchun)
- **Refresh tokenlar + HttpOnly Cookie:** Kelajakda tokenlarni `localStorage` o‘rniga `HttpOnly; Secure; SameSite=Strict` cookie’da saqlash XSS xavfini yanada kamaytiradi.
- **Ikki bosqichli autentifikatsiya (2FA):** Administrator va o‘qituvchi hisoblari uchun TOTP qo‘shish.
- **API kalitni almashtirish (Rotate):** Agar kelajakda `GEMINI_API_KEY` yoki `JWT_SECRET` sizib chiqsa: (1) Google AI Studio’da eski kalitni darhol `Revoke` qiling va yangisini yarating; (2) Render Dashboard → Environment bo‘limida `GEMINI_API_KEY` va `JWT_SECRET` qiymatlarini yangilang va servisni qayta ishga tushiring.
