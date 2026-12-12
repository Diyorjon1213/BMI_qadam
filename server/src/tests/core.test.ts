import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { analyzeWorkspace, evaluateSubmission, EvalRule } from '../evaluator';
import { signToken } from '../auth';
import { gradeUpdateSchema, loginSchema, registerSchema } from '../validation';
import { generateAiAdvice } from '../aiAdvisor';
import { app } from '../index';

describe('Scratch Evaluator & Algorithmic Profile', () => {
  it('returns empty profile and 0 score for empty workspace', () => {
    const rules: EvalRule[] = [
      { id: 'ev', label: 'Hodisa', kind: 'requires', feature: 'events', weight: 50, hints: ['Hodisa qo‘ying'] },
      { id: 'lp', label: 'Sikl', kind: 'requires', feature: 'loops', weight: 50, hints: ['Sikl qo‘ying'] },
    ];
    const res = evaluateSubmission({}, rules, 1);
    expect(res.profile.blockCount).toBe(0);
    expect(res.profile.events).toHaveLength(0);
    expect(res.score).toBe(0);
    expect(res.feedback.hints.length).toBeGreaterThan(0);
  });

  it('detects loops, nested conditionals, variables, and parallelism accurately', () => {
    const ws = {
      blocks: {
        blocks: [
          {
            type: 'scratch_when_flag',
            next: {
              block: {
                type: 'scratch_repeat',
                inputs: {
                  DO: {
                    block: {
                      type: 'scratch_if',
                      inputs: { DO: { block: { type: 'scratch_change_var' } } },
                    },
                  },
                },
              },
            },
          },
          {
            type: 'scratch_when_flag',
            next: { block: { type: 'scratch_move' } },
          },
        ],
      },
    };

    const profile = analyzeWorkspace(ws);
    expect(profile.events).toContain('scratch_when_flag');
    expect(profile.loops).toBe(true);
    expect(profile.conditionals).toBe(true);
    expect(profile.nested).toBe(true);
    expect(profile.variables).toBe(true);
    expect(profile.parallelism).toBe(true);
    expect(profile.motion).toBe(true);
  });

  it('adapts hint specificity based on attempt number', () => {
    const rules: EvalRule[] = [
      { id: 'lp', label: 'Sikl', kind: 'requires', feature: 'loops', weight: 100, hints: ['Umumiy maslahat', 'Aniqroq maslahat', 'To‘liq yo‘riqnoma'] },
    ];
    const r1 = evaluateSubmission({}, rules, 1);
    const r3 = evaluateSubmission({}, rules, 3);
    expect(r1.feedback.hints[0]).toBe('Umumiy maslahat');
    expect(r3.feedback.hints[0]).toBe('To‘liq yo‘riqnoma');
  });
});

describe('Zod Validation Schemas', () => {
  it('rejects weak registration password and invalid login chars', () => {
    expect(registerSchema.safeParse({ login: 'ab', password: '123', fullName: 'Ali' }).success).toBe(false);
    expect(registerSchema.safeParse({ login: 'ali_01', password: 'strongPass1', fullName: 'Ali Valiyev' }).success).toBe(true);
    expect(loginSchema.safeParse({ login: '', password: '' }).success).toBe(false);
  });

  it('validates grade bounds 0..100', () => {
    expect(gradeUpdateSchema.safeParse({ score: 105, teacherNote: '' }).success).toBe(false);
    expect(gradeUpdateSchema.safeParse({ score: -5, teacherNote: '' }).success).toBe(false);
    expect(gradeUpdateSchema.safeParse({ score: 92, teacherNote: 'Barakalla' }).success).toBe(true);
  });
});

describe('Offline AI Socratic Fallback', () => {
  it('returns Uzbek pedagogical guidance when GEMINI_API_KEY is unset', async () => {
    const prev = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = '';
    const profile = analyzeWorkspace({});
    const advice = await generateAiAdvice({
      taskTitle: 'Kvadrat chizish',
      taskStatement: 'Sikl bilan kvadrat chizing',
      pseudocode: '',
      profile,
      rules: [],
      attempt: 1,
    });
    process.env.GEMINI_API_KEY = prev;
    expect(advice.source).toBe('local');
    expect(advice.message.length).toBeGreaterThan(20);
  });
});

describe('HTTP Security & Role Guards (Supertest)', () => {
  it('exposes /api/health with targetGrade and demoLoginEnabled flag', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(typeof res.body.demoLoginEnabled).toBe('boolean');
    expect(typeof res.body.targetGrade).toBe('string');
  });

  it('blocks unauthenticated access to protected endpoints with 401', async () => {
    const res = await request(app).get('/api/admin/overview');
    expect(res.status).toBe(401);
  });

  it('blocks STUDENT role from accessing ADMIN and TEACHER endpoints with 403', async () => {
    const studentToken = signToken({ userId: 'test-student-id', role: 'STUDENT', fullName: 'Test Student' });
    const adminRes = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(adminRes.status).toBe(403);

    const teacherRes = await request(app)
      .get('/api/teacher/dashboard')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(teacherRes.status).toBe(403);
  });
});
