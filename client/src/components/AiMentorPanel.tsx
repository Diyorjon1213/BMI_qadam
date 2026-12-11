import React, { useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import { apiFetch } from '../api';

interface AiMentorPanelProps {
  taskId?: string;
  taskTitle: string;
  taskStatement: string;
  workspace: any;
  pseudocode: string;
  attempt: number;
}

interface ChatMsg {
  role: 'ai' | 'user';
  text: string;
  nextStep?: string;
  source?: 'gemini' | 'local';
}

export const AiMentorPanel: React.FC<AiMentorPanelProps> = ({
  taskId,
  taskTitle,
  taskStatement,
  workspace,
  pseudocode,
  attempt,
}) => {
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'ai',
      text: 'Salom! Men QADAM AI ustoziman. Bloklaringizni tahlil qilib, tayyor javobni aytmasdan to‘g‘ri yo‘lga yo‘naltiraman. Qiyinchilik bo‘lsa bemalol so‘rang!',
    },
  ]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);

  const askAi = async (customQuestion?: string) => {
    const q = (customQuestion ?? question).trim();
    if (q) {
      setMessages((prev) => [...prev, { role: 'user', text: q }]);
      setQuestion('');
    } else {
      setMessages((prev) => [...prev, { role: 'user', text: 'Hozirgi bloklarimni tekshirib, maslahat bering.' }]);
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/advice', {
        method: 'POST',
        body: JSON.stringify({
          taskId,
          taskTitle,
          taskStatement,
          workspace,
          pseudocode,
          question: q || undefined,
          attempt,
        }),
      });
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: res.message, nextStep: res.nextStep, source: res.source },
      ]);
    } catch (e: any) {
      setMessages((prev) => [...prev, { role: 'ai', text: e.message || 'Xatolik yuz berdi' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="studio-card"
      style={{
        padding: '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        background: 'var(--ebony)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: '8px',
              background: 'var(--sandy)',
              color: 'var(--ink-on-sandy)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Bot size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '14px' }}>AI Ustoz Maslahati</div>
            <div style={{ fontSize: '11.5px', color: 'var(--ink-subtle)' }}>Sokratik yo‘naltiruvchi yordamchi</div>
          </div>
        </div>
        <button className="btn-outline-sandy" style={{ padding: '6px 10px', fontSize: '12px' }} onClick={() => askAi()} disabled={loading}>
          <Sparkles size={14} /> Tahlil qil
        </button>
      </div>

      <div
        style={{
          maxHeight: '180px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          paddingRight: '4px',
        }}
      >
        {messages.map((m, idx) => (
          <div
            key={idx}
            style={{
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '92%',
              padding: '9px 12px',
              borderRadius: '10px',
              fontSize: '13px',
              lineHeight: 1.45,
              background: m.role === 'user' ? 'var(--sandy)' : 'var(--ebony-deep)',
              color: m.role === 'user' ? 'var(--ink-on-sandy)' : 'var(--ink)',
              border: m.role === 'user' ? 'none' : '1px solid var(--ebony-border)',
              fontWeight: m.role === 'user' ? 600 : 400,
            }}
          >
            <div>{m.text}</div>
            {m.nextStep && (
              <div style={{ marginTop: '6px', fontSize: '12px', color: 'var(--sandy)', fontWeight: 600 }}>
                → {m.nextStep}
              </div>
            )}
          </div>
        ))}
        {loading && <div style={{ fontSize: '12px', color: 'var(--sandy)' }}>AI bloklaringizni tahlil qilmoqda...</div>}
      </div>

      <div style={{ display: 'flex', gap: '6px' }}>
        <input
          className="studio-input"
          style={{ padding: '8px 11px', fontSize: '13px' }}
          placeholder="Savolingizni yozing (masalan: sikl qanday ishlaydi?)"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && question.trim() && askAi()}
        />
        <button className="btn-sandy" style={{ padding: '8px 12px' }} onClick={() => askAi()} disabled={loading}>
          <Send size={15} />
        </button>
      </div>
    </div>
  );
};
