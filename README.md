# QADAM Studio — Scratch Interaktiv Ta’lim Platformasi

Maktab o‘quvchilariga algoritmlash va dasturlash asoslarini Scratch bloklari yordamida o‘rgatuvchi interaktiv veb-platforma (Bitiruv malakaviy ishi loyihasi).

## Asosiy imkoniyatlar
- **O‘zbekcha Scratch 3.0 blok muharriri** (`blockly` + `zelos` rendereri) va jonli HTML5 Canvas sahna (VM)
- **Matnli psevdokod** (bloklardan real-vaqtda kod generatsiyasi)
- **O‘zbekcha video darsliklar to‘plami** (10 ta dars + vaqt belgilari va nazariya)
- **3 xil interaktiv o‘yin:** Xazina ovi (Labirint), Xatoni top (Debug), Naqsh ustasi
- **Gibrid AI Ustoz:** Gemini API + oflayn Sokratik tahlilchi
- **Avtomatik baholash va O‘qituvchi nazorat paneli**
- **Sinf reytingi** (Dark Mode va Kunduzgi Earthy Forest rejimi)

## Ishga tushirish

```bash
# 1. Backend
cd server
cp .env.example .env
npm install
npx prisma db push
npm run db:seed
npm run dev

# 2. Frontend (yangi terminalda)
cd client
npm install
npm run dev
```

> **Xavfsizlik eslatmasi:** Admin paroli `ADMIN_PASSWORD` muhit o‘zgaruvchisidan olinadi. Batafsil: [SECURITY.md](./SECURITY.md).
