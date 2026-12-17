import React, { useState } from 'react';
import { Bot, Send, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../api';

interface AiChatViewProps {
  userRole: 'STUDENT' | 'TEACHER' | 'ADMIN';
  userName: string;
}

interface Message {
  role: 'ai' | 'user';
  text: string;
  time: string;
}

export const AiChatView: React.FC<AiChatViewProps> = ({ userRole, userName }) => {
  const isTeacher = userRole === 'TEACHER' || userRole === 'ADMIN';
  const quickPrompts = isTeacher
    ? [
        '6-sinf uchun 45 daqiqalik Scratch sikl darsi rejasini tuzib ber',
        'Shartli algoritmlar uchun qiziqarli amaliy topshiriq g‘oyasi ber',
        'O‘quvchilar loyihasini qanday mezonlar bilan baholasam bo‘ladi?',
      ]
    : [
        'Sikl (takrorlash) bloki qanday ishlaydi? Misol keltir',
        '«Agar ... bo‘lsa» shart blokini o‘yinda qanday ishlatsam bo‘ladi?',
        'Scratchda o‘zgaruvchi nima uchun kerak?',
        'Yangi boshlovchi uchun qiziqarli o‘yin loyiha g‘oyasi ber',
      ];

  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'ai',
      text: isTeacher
        ? `Assalomu alaykum, ${userName}! Men QADAM AI metodistiman. Dars rejalari, Scratch topshiriqlari va o‘quvchilarni baholash bo‘yicha istalgan savolingizni bering.`
        : `Salom, ${userName}! Men QADAM AI ustoziman. Scratch bloklari, algoritmlar yoki o‘yin yasash bo‘yicha xohlagan savolingizni so‘rashingiz mumkin.`,
      time: new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const send = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || loading) return;
    const now = new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [...prev, { role: 'user', text: content, time: now }]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<{ reply: string }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: content, history: messages.slice(-6) }),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: res.reply,
          time: new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (e: any) {
      setMessages((prev) => [...prev, { role: 'ai', text: e.message || 'Xatolik yuz berdi', time: now }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '860px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px', height: 'calc(100vh - 90px)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '23px', fontWeight: 700 }}>
            {isTeacher ? 'AI Metodist yordamchi' : 'AI Ustoz bilan suhbat'}
          </h1>
          <p style={{ margin: '3px 0 0', fontSize: '13px', color: 'var(--ink-muted)' }}>
            Scratch, algoritmlash va loyihalar bo‘yicha shaxsiy sun’iy intellekt chati
          </p>
        </div>
        <button
          className="btn-ghost"
          onClick={() => setMessages((prev) => prev.slice(0, 1))}
          title="Suhbatni tozalash"
        >
          <Trash2 size={14} /> Tozalash
        </button>
      </div>

      {/* Quick Prompt Chips */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {quickPrompts.map((p, i) => (
          <button
            key={i}
            className="btn-ghost"
            style={{ fontSize: '12px', padding: '6px 11px' }}
            onClick={() => send(p)}
          >
            <Sparkles size={12} color="var(--sandy)" /> {p}
          </button>
        ))}
      </div>

      {/* Chat Transcript */}
      <div
        className="studio-card"
        style={{
          flex: 1,
          padding: '18px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '80%',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <div
              style={{
                padding: '12px 15px',
                borderRadius: '12px',
                fontSize: '14px',
                lineHeight: 1.55,
                background: m.role === 'user' ? 'var(--sandy)' : 'var(--ebony-deep)',
                color: m.role === 'user' ? 'var(--ink-on-sandy)' : 'var(--ink)',
                border: m.role === 'user' ? 'none' : '1px solid var(--ebony-border)',
                fontWeight: m.role === 'user' ? 600 : 400,
                whiteSpace: 'pre-wrap',
              }}
            >
              {m.role === 'ai' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 700, color: 'var(--sandy)', marginBottom: '5px' }}>
                  <Bot size={13} /> QADAM AI
                </div>
              )}
              {m.text}
            </div>
            <span className="tabular" style={{ fontSize: '11px', color: 'var(--ink-subtle)', alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
              {m.time}
            </span>
          </div>
        ))}
        {loading && <div style={{ fontSize: '13px', color: 'var(--ink-muted)' }}>AI javob tayyorlamoqda...</div>}
      </div>

      {/* Composer */}
      <div className="studio-card" style={{ padding: '10px', display: 'flex', gap: '8px' }}>
        <input
          className="studio-input"
          placeholder="Savolingizni yozing va Enter bosing..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
        />
        <button className="btn-sandy" onClick={() => send()} disabled={loading || !input.trim()}>
          <Send size={15} /> Yuborish
        </button>
      </div>
    </div>
  );
};
