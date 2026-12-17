import React, { useEffect, useState } from 'react';
import { Award, BookOpen, CheckCircle2, Clock, Lock, LogOut, Save, Shield, User as UserIcon, Zap } from 'lucide-react';
import { apiFetch } from '../api';
import { User } from '../types';

interface ProfileViewProps {
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
}

const ALL_BADGES = [
  { name: 'Birinchi Qadam', desc: 'Ilk Scratch topshirig‘ini bajardi' },
  { name: 'Sikl Ustasi', desc: 'Takrorlanuvchi algoritmni muvaffaqiyatli qo‘lladi' },
  { name: 'Xazina Ovchisi', desc: 'Labirint o‘yinida marraga yetib bordi' },
  { name: 'Xato Ovchisi', desc: 'Debug o‘yinida barcha xatolarni tuzatdi' },
  { name: 'Naqsh Ustasi', desc: 'Qalam bilan geometrik naqsh chizdi' },
  { name: 'Mukammal Yechim', desc: 'Topshiriqdan 100/100 ball oldi' },
  { name: 'Algoritm Ustasi', desc: '400+ XP to‘pladi' },
];

function initials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();
}

export const ProfileView: React.FC<ProfileViewProps> = ({ onUserUpdated, onLogout }) => {
  const [profile, setProfile] = useState<any>(null);
  const [tab, setTab] = useState<'overview' | 'badges' | 'settings'>('overview');
  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const load = async () => {
    const data = await apiFetch('/api/profile');
    setProfile(data);
    setFullName(data.fullName || '');
    setBio(data.bio || '');
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      const updated = await apiFetch<User>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, bio, newPassword: newPassword || undefined }),
      });
      onUserUpdated(updated);
      setNewPassword('');
      setNotice('Profil ma’lumotlari muvaffaqiyatli saqlandi.');
      load();
    } catch (err: any) {
      setNotice(err.message || 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return (
      <div className="studio-card" style={{ padding: '40px', textAlign: 'center', color: 'var(--ink-muted)' }}>
        Profil yuklanmoqda...
      </div>
    );
  }

  const nextLevelXp = profile.level * 100;
  const levelProgress = Math.min(100, Math.round(((profile.xp % 100) / 100) * 100));
  const roleLabel =
    profile.role === 'ADMIN' ? 'Bosh Administrator' : profile.role === 'TEACHER' ? 'O‘qituvchi' : 'O‘quvchi';

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Top Profile Identity Header */}
      <div
        className="studio-card"
        style={{
          padding: '22px 24px',
          borderTop: '2px solid var(--sandy)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '18px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '16px',
              background: 'var(--ebony-elevated)',
              border: '1.5px solid var(--sandy-border)',
              color: 'var(--sandy)',
              fontWeight: 800,
              fontSize: '22px',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            {initials(profile.fullName)}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 700 }}>{profile.fullName}</h1>
              <span className="pill pill-sandy">{roleLabel}</span>
            </div>
            <div style={{ fontSize: '13px', color: 'var(--ink-muted)', marginTop: '4px' }}>
              @{profile.login} {profile.bio ? `· ${profile.bio}` : ''}
            </div>
            {profile.classes?.length > 0 && (
              <div style={{ fontSize: '12px', color: 'var(--ink-subtle)', marginTop: '4px' }}>
                Guruhlar: {profile.classes.map((c: any) => c.name).join(', ')}
              </div>
            )}
          </div>
        </div>

        {/* Level & XP Progress + Logout inside Profile */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '220px' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '6px' }}>
              <span style={{ fontWeight: 600, color: 'var(--ink)' }}>Daraja {profile.level}</span>
              <span className="tabular" style={{ color: 'var(--sandy)', fontWeight: 700 }}>
                {profile.xp} / {nextLevelXp} XP
              </span>
            </div>
            <div style={{ height: '7px', background: 'var(--ebony-deep)', borderRadius: '999px', overflow: 'hidden' }}>
              <div style={{ width: `${Math.max(8, levelProgress)}%`, height: '100%', background: 'var(--sandy)', borderRadius: '999px' }} />
            </div>
          </div>
          <button
            className="btn-ghost"
            onClick={onLogout}
            style={{ justifyContent: 'center', color: 'var(--err)', borderColor: 'rgba(248, 113, 113, 0.3)' }}
          >
            <LogOut size={14} /> Profildan chiqish
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
        {[
          { label: 'O‘rtacha natija', value: `${profile.stats.avgScore}%`, icon: Zap },
          { label: 'Topshirilgan ishlar', value: profile.stats.submissionsCount, icon: CheckCircle2 },
          { label: 'Ko‘rilgan videolar', value: profile.stats.videosCompleted, icon: BookOpen },
          { label: 'Yutuq nishonlari', value: profile.badges.length, icon: Award },
        ].map((k, i) => {
          const Icon = k.icon;
          return (
            <div key={i} className="studio-card" style={{ padding: '15px 17px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--ink-muted)', fontSize: '12px' }}>
                <span>{k.label}</span>
                <Icon size={15} />
              </div>
              <div className="tabular" style={{ fontSize: '24px', fontWeight: 700, marginTop: '6px' }}>
                {k.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Segmented Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="seg-tabs">
          <button className={`seg-tab ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
            Faollik va natijalar
          </button>
          <button className={`seg-tab ${tab === 'badges' ? 'active' : ''}`} onClick={() => setTab('badges')}>
            Yutuq nishonlari ({profile.badges.length})
          </button>
          <button className={`seg-tab ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
            Hisob sozlamalari
          </button>
        </div>
      </div>

      {/* TAB 1: Overview & Activity */}
      {tab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', alignItems: 'start' }}>
          <div className="studio-card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--ebony-border)', fontWeight: 600, fontSize: '14.5px' }}>
              Oxirgi baholangan topshiriqlar
            </div>
            {profile.recentSubmissions.length === 0 ? (
              <div style={{ padding: '24px', fontSize: '13px', color: 'var(--ink-muted)' }}>Hali topshiriq yuborilmagan.</div>
            ) : (
              <table className="pro-table">
                <tbody>
                  {profile.recentSubmissions.map((s: any) => (
                    <tr key={s.id}>
                      <td style={{ fontWeight: 500 }}>{s.taskTitle}</td>
                      <td className="tabular" style={{ textAlign: 'right', fontWeight: 700, color: s.score >= 70 ? 'var(--ok)' : 'var(--sandy)' }}>
                        {s.score}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="studio-card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--ebony-border)', fontWeight: 600, fontSize: '14.5px' }}>
              Faollik tarixi
            </div>
            <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {profile.recentActivities.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--ink-muted)' }}>Faollik qayd etilmagan.</div>
              ) : (
                profile.recentActivities.slice(0, 8).map((a: any) => (
                  <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <Clock size={13} color="var(--ink-subtle)" />
                      <span style={{ fontWeight: 600 }}>{a.action}</span>
                      {a.target && (
                        <span style={{ color: 'var(--ink-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          — {a.target}
                        </span>
                      )}
                    </div>
                    <span className="tabular" style={{ color: 'var(--ink-subtle)', fontSize: '11.5px', flexShrink: 0 }}>
                      {new Date(a.createdAt).toLocaleDateString('uz-UZ')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Badges Gallery */}
      {tab === 'badges' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          {ALL_BADGES.map((b) => {
            const owned = profile.badges.includes(b.name);
            return (
              <div
                key={b.name}
                className="studio-card"
                style={{
                  padding: '16px',
                  opacity: owned ? 1 : 0.55,
                  borderTop: owned ? '2px solid var(--sandy)' : '1px solid var(--ebony-border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  {owned ? <Award size={18} color="var(--sandy)" /> : <Lock size={16} color="var(--ink-subtle)" />}
                  <span className={`pill ${owned ? 'pill-ok' : 'pill-muted'}`}>{owned ? 'Olingan' : 'Yopiq'}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '14px' }}>{b.name}</div>
                <div style={{ fontSize: '12.5px', color: 'var(--ink-muted)', marginTop: '4px', lineHeight: 1.45 }}>{b.desc}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: Profile Settings */}
      {tab === 'settings' && (
        <form onSubmit={handleSave} className="studio-card" style={{ padding: '22px', maxWidth: '580px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '15px' }}>
            <UserIcon size={16} color="var(--sandy)" /> Shaxsiy ma’lumotlarni tahrirlash
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--ink-muted)', marginBottom: '6px' }}>
              Ism va familiya
            </label>
            <input className="studio-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--ink-muted)', marginBottom: '6px' }}>
              Qisqa ma’lumot (Bio)
            </label>
            <textarea
              className="studio-input"
              rows={3}
              placeholder="Masalan: 6-sinf o‘quvchisi, Scratch va robototexnikaga qiziqaman"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: 'var(--ink-muted)', marginBottom: '6px' }}>
              <Shield size={13} /> Yangi parol (ixtiyoriy, kamida 6 belgi)
            </label>
            <input
              type="password"
              className="studio-input"
              placeholder="O‘zgartirmaslik uchun bo‘sh qoldiring"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>

          {notice && <div className="pill pill-ok" style={{ alignSelf: 'flex-start', padding: '7px 12px' }}>{notice}</div>}

          <button type="submit" className="btn-sandy" style={{ alignSelf: 'flex-start' }} disabled={saving}>
            <Save size={14} /> {saving ? 'Saqlanmoqda...' : 'O‘zgarishlarni saqlash'}
          </button>
        </form>
      )}
    </div>
  );
};
