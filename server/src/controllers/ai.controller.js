import * as aiService from '../services/ai.service.js';
import { aiChatSchema } from '../validators/schemas.js';

export async function advice(req, res) {
  try {
    const data = await aiService.getTaskAdvice(req.body || {});
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'AI maslahatchi bilan bog‘lanishda xatolik' });
  }
}

export async function chat(req, res) {
  const parsed = aiChatSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Savol matnini kiriting' });
  }
  try {
    const data = await aiService.chatWithAi({
      message: parsed.data.message,
      role: req.user.role,
      history: Array.isArray(req.body?.history) ? req.body.history : [],
    });
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'AI chat xatoligi' });
  }
}
