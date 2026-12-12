import React, { useEffect, useState } from 'react';
import { Activity, Lock, Plus, Search, ShieldCheck, Trash2, Unlock, Users, X } from 'lucide-react';
import { apiFetch } from '../api';

export const AdminPanel: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<'users' | 'classes' | 'audit'>('users');
  const [search, setSearch] = useState('');
  const [createModal, setCreateModal] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newLogin, setNewLogin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('STUDENT');

  const load = async () => {
    const res = await apiFetch('/api/admin/overview');
    setData(res);
  };

  useEffect(() => {
    load();
  }, []);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ fullName: newFullName, login: newLogin, password: newPassword, role: newRole }),
    });
    setCreateModal(false);
    setNewFullName('');
    setNewLogin('');
    load();
  };

  const updateUser = async (id: string, patch: any) => {
    await apiFetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    load();
  };

  const [clearNotice, setClearNotice] = useState('');

  const clearDemoData = async () => {
    const res = await apiFetch('/api/admin/clear-demo', { method: 'POST' });
    setClearNotice(`Demo ma’lumotlar tozalandi (ishlar: ${res.deleted.submissions}, testlar: ${res.deleted.tests})`);
    load();
  };

  if (!data) {
    return (
      <div className="studio-card" style={{ padding: '40px', textAlign: 'center', color: 'var(--ink-muted)' }}>
        Administrator konsoli yuklanmoqda...
      </div>
    );
  }

  const filteredUsers = data.users.filter(
    (u: any) =>
      u.fullName.toLowerCase().includes(search.toLowerCase()) ||
      u.login.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ maxWidth: '1180px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Enterprise Admin Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 700, color: 'var(--sandy)', letterSpacing: '0.06em' }}>
            <ShieldCheck size={14} /> TIZIM BOSHQARUV KONSOLI
          </div>
          <h1 style={{ margin: '4px 0 0', fontSize: '24px', fontWeight: 700 }}>QADAM Platforma Administratsiyasi</h1>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button className="btn-ghost" onClick={clearDemoData} style={{ color: 'var(--err)' }}>
            <Trash2 size={14} /> Demo ma’lumotlarni tozalash
          </button>
          <button className="btn-sandy" onClick={() => setCreateModal(true)}>
            <Plus size={15} /> Yangi foydalanuvchi
          </button>
        </div>
      </div>
      {clearNotice && <div className="pill pill-ok" style={{ alignSelf: 'flex-start', padding: '7px 12px' }}>{clearNotice}</div>}

      {/* System Metrics Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
        {[
          { label: 'Jami foydalanuvchilar', value: data.stats.totalUsers, note: `${data.stats.studentsCount} o‘quvchi · ${data.stats.teachersCount} ustoz` },
          { label: 'Faol guruhlar', value: data.stats.classesCount, note: `${data.stats.messagesCount} ta chat xabari` },
          { label: 'Topshirilgan ishlar', value: data.stats.submissionsCount, note: 'Avtomatik baholangan' },
          { label: 'Umumiy o‘rtacha ball', value: `${data.stats.avgScore}%`, note: 'Platforma bo‘yicha', accent: true },
        ].map((k, i) => (
          <div
            key={i}
            className="studio-card"
            style={{ padding: '16px 18px', borderTop: k.accent ? '2px solid var(--sandy)' : '1px solid var(--ebony-border)' }}
          >
            <div style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>{k.label}</div>
            <div className="tabular" style={{ fontSize: '26px', fontWeight: 700, color: k.accent ? 'var(--sandy)' : 'var(--ink)', margin: '6px 0 3px' }}>
              {k.value}
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--ink-subtle)' }}>{k.note}</div>
          </div>
        ))}
      </div>

      {/* Segmented Console Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div className="seg-tabs">
          <button className={`seg-tab ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
            <Users size={13} style={{ marginRight: 5, verticalAlign: -2 }} /> Foydalanuvchilar ({data.users.length})
          </button>
          <button className={`seg-tab ${tab === 'classes' ? 'active' : ''}`} onClick={() => setTab('classes')}>
            Guruhlar ({data.classes.length})
          </button>
          <button className={`seg-tab ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>
            <Activity size={13} style={{ marginRight: 5, verticalAlign: -2 }} /> Audit jurnali
          </button>
        </div>

        {tab === 'users' && (
          <div style={{ position: 'relative' }}>
            <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-subtle)' }} />
            <input
              className="studio-input"
              style={{ padding: '6px 10px 6px 28px', width: '220px', fontSize: '12.5px' }}
              placeholder="Ism yoki login qidirish..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
      </div>

      {/* TAB 1: Users Table */}
      {tab === 'users' && (
        <div className="studio-card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="pro-table">
              <thead>
                <tr>
                  <th>Foydalanuvchi</th>
                  <th>Login</th>
                  <th>Rol</th>
                  <th>XP / Daraja</th>
                  <th>Holat</th>
                  <th style={{ textAlign: 'right' }}>Amal</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u: any) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.fullName}</td>
                    <td className="font-mono" style={{ color: 'var(--ink-muted)', fontSize: '12.5px' }}>@{u.login}</td>
                    <td>
                      <select
                        className="studio-input"
                        style={{ padding: '4px 8px', width: '125px', fontSize: '12px' }}
                        value={u.role}
                        onChange={(e) => updateUser(u.id, { role: e.target.value })}
                      >
                        <option value="STUDENT">STUDENT</option>
                        <option value="TEACHER">TEACHER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="tabular" style={{ color: 'var(--ink-muted)' }}>
                      {u.xp} XP · Lvl {u.level}
                    </td>
                    <td>
                      <span className={`pill ${u.isActive ? 'pill-ok' : 'pill-err'}`}>
                        {u.isActive ? 'Faol' : 'Bloklangan'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn-ghost"
                        style={{ padding: '5px 10px', fontSize: '12px' }}
                        onClick={() => updateUser(u.id, { isActive: !u.isActive })}
                      >
                        {u.isActive ? <Lock size={13} /> : <Unlock size={13} />}
                        {u.isActive ? 'Bloklash' : 'Ochish'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Classes Table */}
      {tab === 'classes' && (
        <div className="studio-card" style={{ overflow: 'hidden' }}>
          <table className="pro-table">
            <thead>
              <tr>
                <th>Guruh nomi</th>
                <th>O‘qituvchi</th>
                <th>O‘quv yili</th>
                <th>O‘quvchilar</th>
                <th style={{ textAlign: 'right' }}>Chat xabarlari</th>
              </tr>
            </thead>
            <tbody>
              {data.classes.map((c: any) => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 600 }}>{c.name}</td>
                  <td style={{ color: 'var(--ink-muted)' }}>{c.teacherName}</td>
                  <td className="tabular" style={{ color: 'var(--ink-muted)' }}>{c.academicYr}</td>
                  <td className="tabular">{c.membersCount} nafar</td>
                  <td className="tabular" style={{ textAlign: 'right', color: 'var(--ink-muted)' }}>{c.messagesCount} ta</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: Security Audit Logs */}
      {tab === 'audit' && (
        <div className="studio-card" style={{ overflow: 'hidden' }}>
          <table className="pro-table">
            <thead>
              <tr>
                <th>Foydalanuvchi</th>
                <th>Rol</th>
                <th>Harakat</th>
                <th>Obyekt</th>
                <th style={{ textAlign: 'right' }}>Vaqt</th>
              </tr>
            </thead>
            <tbody>
              {data.auditLogs.map((l: any) => (
                <tr key={l.id}>
                  <td style={{ fontWeight: 600 }}>{l.userName}</td>
                  <td><span className="pill pill-muted">{l.userRole}</span></td>
                  <td className="font-mono" style={{ fontSize: '12px', color: 'var(--sandy)' }}>{l.action}</td>
                  <td style={{ color: 'var(--ink-muted)' }}>{l.target || '—'}</td>
                  <td className="tabular" style={{ textAlign: 'right', color: 'var(--ink-subtle)', fontSize: '12px' }}>
                    {new Date(l.createdAt).toLocaleString('uz-UZ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create User Modal */}
      {createModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 100, display: 'grid', placeItems: 'center', padding: '20px' }}
          onClick={() => setCreateModal(false)}
        >
          <form
            onSubmit={createUser}
            className="studio-card"
            style={{ width: '100%', maxWidth: '440px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '12px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px' }}>Yangi foydalanuvchi qo‘shish</h3>
              <button type="button" className="btn-ghost" style={{ padding: '6px' }} onClick={() => setCreateModal(false)}>
                <X size={16} />
              </button>
            </div>
            <input className="studio-input" placeholder="F.I.Sh." value={newFullName} onChange={(e) => setNewFullName(e.target.value)} required />
            <input className="studio-input" placeholder="Login" value={newLogin} onChange={(e) => setNewLogin(e.target.value)} required />
            <input className="studio-input" placeholder="Parol" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            <select className="studio-input" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
              <option value="STUDENT">O‘quvchi (STUDENT)</option>
              <option value="TEACHER">O‘qituvchi (TEACHER)</option>
              <option value="ADMIN">Administrator (ADMIN)</option>
            </select>
            <button type="submit" className="btn-sandy" style={{ justifyContent: 'center' }}>
              Yaratish
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
