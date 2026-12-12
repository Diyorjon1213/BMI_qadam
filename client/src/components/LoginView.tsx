import React, { useEffect, useState } from 'react';
import { Bot, Gamepad2, GraduationCap, PlayCircle, Sparkles, UserCheck } from 'lucide-react';
import { apiFetch, setToken } from '../api';
import { User } from '../types';
import { QadamLogo } from './QadamLogo';

interface LoginViewProps {
  onLogin: (user: User) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoEnabled, setDemoEnabled] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setDemoEnabled(Boolean(d?.demoLoginEnabled)))
      .catch(() => setDemoEnabled(false));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = mode === 'login' ? { login, password } : { login, password, fullName };
      const res = await apiFetch<{ token: string; user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setToken(res.token);
      onLogin(res.user);
    } catch (err: any) {
      setError(err.message || 'Kirishda xatolik');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (role: 'STUDENT' | 'TEACHER') => {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      setToken(res.token);
      onLogin(res.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1.15fr) minmax(360px, 0.85fr)',
        background: 'var(--ebony-deep)',
      }}
    >
      {/* Left Editorial Hero Panel */}
      <div
        style={{
          padding: '48px 56px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderRight: '2px solid var(--ebony-border)',
          background:
            'radial-gradient(circle at 12% 18%, rgba(254, 239, 76, 0.12), transparent 42%), var(--ebony-deep)',
        }}
      >
        <QadamLogo size={44} />

        <div style={{ maxWidth: '580px', margin: '36px 0' }}>
          <span className="pill pill-sandy" style={{ marginBottom: '18px' }}>
            <Sparkles size={13} /> O‘ZBEK TILIDAGI ALGORITMLASH STUDIYASI
          </span>
          <h1
            style={{
              margin: '0 0 18px',
              fontSize: 'clamp(36px, 4.4vw, 54px)',
              lineHeight: 1.06,
              color: 'var(--ink)',
            }}
          >
            Bloklardan <span style={{ color: 'var(--sandy)' }}>algoritmik tafakkur</span> sari ilk qadam.
          </h1>
          <p style={{ margin: '0 0 28px', fontSize: '16px', lineHeight: 1.65, color: 'var(--ink-muted)' }}>
            Maktab o‘quvchilari uchun o‘zbekcha Scratch blok muharriri, video darsliklar, interaktiv algoritmik o‘yinlar,
            avtomatik baholash va Sokratik sun’iy intellekt ustozi yagona platformada.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            {[
              { icon: PlayCircle, title: 'Video darsliklar', desc: 'Vaqt belgilari va qisqa nazariya bilan' },
              { icon: Gamepad2, title: 'Interaktiv o‘yinlar', desc: 'Labirint, Xatoni top va Naqsh ustasi' },
              { icon: Bot, title: 'AI Ustoz maslahati', desc: 'Tayyor javobsiz to‘g‘ri yo‘naltirish' },
              { icon: GraduationCap, title: 'O‘qituvchi tahlili', desc: 'Sinf natijalari va avtomatik profil' },
            ].map((f, i) => {
              const Icon = f.icon;
              return (
                <div
                  key={i}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: 'var(--ebony)',
                    border: '1.5px solid var(--ebony-border)',
                  }}
                >
                  <Icon size={20} color="var(--sandy)" />
                  <div style={{ fontWeight: 800, fontSize: '14px', marginTop: '8px' }}>{f.title}</div>
                  <div style={{ fontSize: '12.5px', color: 'var(--ink-muted)', marginTop: '3px' }}>{f.desc}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ fontSize: '12.5px', color: 'var(--ink-subtle)' }}>
          QADAM Studio · Interaktiv Scratch Ta’lim Platformasi · 2026–2027
        </div>
      </div>

      {/* Right Auth Card */}
      <div style={{ display: 'grid', placeItems: 'center', padding: '36px' }}>
        <div className="studio-card" style={{ width: '100%', maxWidth: '420px', padding: '28px', borderColor: 'var(--sandy-border)' }}>
          <div style={{ display: 'flex', gap: '8px', marginBottom: '22px' }}>
            <button
              type="button"
              onClick={() => setMode('login')}
              className={mode === 'login' ? 'btn-sandy' : 'btn-ghost'}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              Kirish
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={mode === 'register' ? 'btn-sandy' : 'btn-ghost'}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              Ro‘yxatdan o‘tish
            </button>
          </div>

          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {mode === 'register' && (
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: 'var(--ink-muted)' }}>
                  Ism va familiya
                </label>
                <input
                  className="studio-input"
                  placeholder="Masalan: Azizbek Karimov"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: 'var(--ink-muted)' }}>
                Login
              </label>
              <input
                className="studio-input"
                placeholder="ali"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '6px', color: 'var(--ink-muted)' }}>
                Parol
              </label>
              <input
                type="password"
                className="studio-input"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {error && (
              <div className="pill pill-err" style={{ borderRadius: '8px', padding: '10px 12px', fontSize: '13px' }}>
                {error}
              </div>
            )}

            <button type="submit" className="btn-sandy" style={{ justifyContent: 'center', padding: '12px' }} disabled={loading}>
              {loading ? 'Yuklanmoqda...' : mode === 'login' ? 'Platformaga kirish' : 'Hisob yaratish'}
            </button>
          </form>

          {/* Instant Demo Access (Only shown when ENABLE_DEMO_LOGIN=true on server; no Admin shortcut) */}
          {demoEnabled && (
            <div style={{ marginTop: '22px', paddingTop: '18px', borderTop: '1px solid var(--ebony-border)' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ink-subtle)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <UserCheck size={14} color="var(--sandy)" /> DEMO REJIMDA TEZKOR KIRISH
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button type="button" className="btn-outline-sandy" style={{ justifyContent: 'center', fontSize: '12.5px', padding: '8px' }} onClick={() => quickLogin('STUDENT')}>
                  O‘quvchi (Demo)
                </button>
                <button type="button" className="btn-outline-sandy" style={{ justifyContent: 'center', fontSize: '12.5px', padding: '8px' }} onClick={() => quickLogin('TEACHER')}>
                  O‘qituvchi (Demo)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
