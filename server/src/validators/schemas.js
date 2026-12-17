import { z } from "zod";

export const loginSchema = z.object({
  login: z.string().trim().min(2, "Login kamida 2 belgi bo‘lsin").max(64),
  password: z.string().min(4, "Parolni kiriting").max(128)
});

export const registerSchema = z.object({
  login: z
    .string()
    .trim()
    .min(3, "Login kamida 3 belgi bo‘lsin")
    .max(40)
    .regex(
      /^[a-zA-Z0-9_.-]+$/,
      "Loginda faqat harf, raqam va _ . - ishlatilsin"
    ),
  password: z
    .string()
    .min(6, "Parol kamida 6 belgidan iborat bo‘lsin")
    .max(128),
  fullName: z.string().trim().min(2, "Ism-familiyani kiriting").max(100)
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  bio: z.string().trim().max(240).optional(),
  newPassword: z
    .string()
    .min(6, "Yangi parol kamida 6 belgi bo‘lsin")
    .max(128)
    .optional()
});

export const createClassSchema = z.object({
  name: z.string().trim().min(2, "Guruh nomini kiriting").max(100),
  description: z.string().trim().max(240).optional().default(""),
  academicYr: z.string().trim().max(30).optional().default("2026–2027")
});

export const addMemberSchema = z
  .object({
    studentId: z.string().uuid().optional(),
    login: z.string().trim().min(2).max(64).optional()
  })
  .refine((d) => Boolean(d.studentId || d.login), {
    message: "studentId yoki login majburiy"
  });

export const groupMessageSchema = z.object({
  content: z.string().trim().min(1, "Xabar bo‘sh bo‘lmasin").max(1000),
  isAnnouncement: z.boolean().optional().default(false)
});

export const gradeUpdateSchema = z.object({
  score: z.number().int().min(0).max(100),
  teacherNote: z.string().trim().max(500).optional().default("")
});

export const aiChatSchema = z.object({
  message: z.string().trim().min(1, "Savol matnini kiriting").max(1000)
});

export const adminCreateUserSchema = z.object({
  login: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-zA-Z0-9_.-]+$/),
  password: z.string().min(6, "Parol kamida 6 belgi bo‘lsin").max(128),
  fullName: z.string().trim().min(2).max(100),
  role: z.enum(["STUDENT", "TEACHER", "ADMIN"]).default("STUDENT")
});

export const adminUpdateUserSchema = z.object({
  role: z.enum(["STUDENT", "TEACHER", "ADMIN"]).optional(),
  isActive: z.boolean().optional(),
  fullName: z.string().trim().min(2).max(100).optional()
});

export const submitTaskSchema = z.object({
  workspace: z.any(),
  pseudocode: z.string().max(10000).optional().default(""),
  behavior: z
    .record(z.string(), z.union([z.boolean(), z.number()]).optional())
    .optional()
    .default({})
});
