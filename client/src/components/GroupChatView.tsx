import React, { useEffect, useRef, useState } from 'react';
import { Megaphone, MessageSquare, Plus, Send, Trash2, UserPlus, Users, X } from 'lucide-react';
import { apiFetch } from '../api';

interface GroupChatViewProps {
  userId: string;
  userRole: 'STUDENT' | 'TEACHER' | 'ADMIN';
}

export const GroupChatView: React.FC<GroupChatViewProps> = ({ userId, userRole }) => {
  const canManage = userRole === 'TEACHER' || userRole === 'ADMIN';
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [isAnnouncement, setIsAnnouncement] = useState(false);

  // Modals for Teachers/Admins
  const [createModal, setCreateModal] = useState(false);
  const [membersModal, setMembersModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadClasses = async () => {
    const list = await apiFetch<any[]>('/api/classes');
    setClasses(list);
    if (!selectedId && list.length > 0) {
      setSelectedId(list[0].id);
    }
  };

  const loadMessages = async (classId: string) => {
    const msgs = await apiFetch<any[]>(`/api/classes/${classId}/messages`);
    setMessages(msgs);
  };

  useEffect(() => {
    loadClasses();
    if (canManage) {
      apiFetch<any[]>('/api/students/all').then(setAllStudents).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    loadMessages(selectedId);
    const timer = window.setInterval(() => loadMessages(selectedId), 5000);
    return () => window.clearInterval(timer);
  }, [selectedId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const activeClass = classes.find((c) => c.id === selectedId) || null;

  const sendMessage = async () => {
    if (!selectedId || !text.trim()) return;
    const msg = await apiFetch(`/api/classes/${selectedId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: text, isAnnouncement }),
    });
    setMessages((prev) => [...prev, msg]);
    setText('');
    setIsAnnouncement(false);
  };

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await apiFetch('/api/classes', {
      method: 'POST',
      body: JSON.stringify({ name: newName, description: newDesc }),
    });
    setNewName('');
    setNewDesc('');
    setCreateModal(false);
    await loadClasses();
    setSelectedId(created.id);
  };

  const addMember = async () => {
    if (!selectedId || !selectedStudentId) return;
    await apiFetch(`/api/classes/${selectedId}/members`, {
      method: 'POST',
      body: JSON.stringify({ studentId: selectedStudentId }),
    });
    setSelectedStudentId('');
    loadClasses();
  };

  const removeMember = async (studentId: string) => {
    if (!selectedId) return;
    await apiFetch(`/api/classes/${selectedId}/members/${studentId}`, { method: 'DELETE' });
    loadClasses();
  };

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', display: 'grid', gridTemplateColumns: '280px minmax(0, 1fr)', gap: '16px', height: 'calc(100vh - 88px)' }}>
      {/* Left: Groups List */}
      <div className="studio-card" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '15.5px', fontWeight: 700 }}>Guruhlar</h2>
          {canManage && (
            <button className="btn-sandy" style={{ padding: '6px 10px', fontSize: '12px' }} onClick={() => setCreateModal(true)}>
              <Plus size={14} /> Yangi
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', overflowY: 'auto' }}>
          {classes.length === 0 ? (
            <div style={{ fontSize: '13px', color: 'var(--ink-muted)', padding: '12px 4px' }}>
              Hozircha guruhlar yo‘q.
            </div>
          ) : (
            classes.map((c) => {
              const isSelected = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  style={{
                    textAlign: 'left',
                    padding: '11px 12px',
                    borderRadius: '10px',
                    background: isSelected ? 'var(--ebony-elevated)' : 'transparent',
                    border: `1px solid ${isSelected ? 'var(--sandy-border)' : 'transparent'}`,
                    color: 'var(--ink)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '3px',
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: '13.5px', color: isSelected ? 'var(--sandy)' : 'var(--ink)' }}>
                    {c.name}
                  </div>
                  <div className="tabular" style={{ fontSize: '11.5px', color: 'var(--ink-subtle)' }}>
                    {c.members.length} o‘quvchi · {c.academicYr}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Active Group Chat Room */}
      <div className="studio-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {activeClass ? (
          <>
            <div
              style={{
                padding: '14px 18px',
                borderBottom: '1px solid var(--ebony-border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700 }}>{activeClass.name}</h2>
                <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                  Ustoz: {activeClass.teacher?.fullName} · {activeClass.members.length} nafar a’zo
                </div>
              </div>
              <button className="btn-ghost" onClick={() => setMembersModal(true)}>
                <Users size={14} /> A’zolar ({activeClass.members.length})
              </button>
            </div>

            <div style={{ flex: 1, padding: '18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {messages.length === 0 ? (
                <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--ink-subtle)', fontSize: '13.5px' }}>
                  <MessageSquare size={28} style={{ opacity: 0.4, marginBottom: '8px' }} />
                  <div>Guruh chatida hali xabarlar yo‘q. Birinchi bo‘lib yozing!</div>
                </div>
              ) : (
                messages.map((m) => {
                  const isMine = m.senderId === userId;
                  const isTeacherMsg = m.sender?.role === 'TEACHER' || m.sender?.role === 'ADMIN';
                  return (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: m.isAnnouncement ? 'stretch' : isMine ? 'flex-end' : 'flex-start',
                        maxWidth: m.isAnnouncement ? '100%' : '76%',
                        padding: '11px 14px',
                        borderRadius: '11px',
                        background: m.isAnnouncement
                          ? 'var(--sandy-dim)'
                          : isMine
                          ? 'var(--ebony-elevated)'
                          : 'var(--ebony-deep)',
                        border: m.isAnnouncement
                          ? '1px solid var(--sandy-border)'
                          : '1px solid var(--ebony-border)',
                        borderTop: m.isAnnouncement ? '2px solid var(--sandy)' : undefined,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
                          {m.isAnnouncement && <Megaphone size={13} color="var(--sandy)" />}
                          <span style={{ color: isTeacherMsg ? 'var(--sandy)' : 'var(--ink)' }}>{m.sender?.fullName}</span>
                          {isTeacherMsg && <span className="pill pill-muted" style={{ fontSize: '10px', padding: '1px 6px' }}>Ustoz</span>}
                        </div>
                        <span className="tabular" style={{ fontSize: '11px', color: 'var(--ink-subtle)' }}>
                          {new Date(m.createdAt).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div style={{ fontSize: '13.5px', lineHeight: 1.5, color: 'var(--ink)', whiteSpace: 'pre-wrap' }}>
                        {m.content}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Message Input Bar */}
            <div style={{ padding: '12px 16px', borderTop: '1px solid var(--ebony-border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {canManage && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--ink-muted)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={isAnnouncement} onChange={(e) => setIsAnnouncement(e.target.checked)} />
                  Muhim e’lon sifatida ajratib yuborish
                </label>
              )}
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  className="studio-input"
                  placeholder="Guruhga xabar yozing..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                />
                <button className="btn-sandy" onClick={sendMessage} disabled={!text.trim()}>
                  <Send size={14} /> Yuborish
                </button>
              </div>
            </div>
          </>
        ) : (
          <div style={{ margin: 'auto', color: 'var(--ink-muted)', fontSize: '14px' }}>
            Muloqot uchun chap tomondan guruhni tanlang.
          </div>
        )}
      </div>

      {/* Create Group Modal */}
      {createModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 100, display: 'grid', placeItems: 'center', padding: '20px' }}
          onClick={() => setCreateModal(false)}
        >
          <form
            onSubmit={createGroup}
            className="studio-card"
            style={{ width: '100%', maxWidth: '440px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px' }}>Yangi guruh yaratish</h3>
              <button type="button" className="btn-ghost" style={{ padding: '6px' }} onClick={() => setCreateModal(false)}>
                <X size={16} />
              </button>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--ink-muted)', marginBottom: '5px' }}>Guruh nomi</label>
              <input className="studio-input" placeholder="Masalan: 7-«B» sinf (Scratch)" value={newName} onChange={(e) => setNewName(e.target.value)} required />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--ink-muted)', marginBottom: '5px' }}>Tavsif (ixtiyoriy)</label>
              <input className="studio-input" placeholder="Algoritmlash va o‘yin yaratish guruhi" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
            </div>
            <button type="submit" className="btn-sandy" style={{ justifyContent: 'center' }}>
              Guruhni yaratish
            </button>
          </form>
        </div>
      )}

      {/* Members Management Modal */}
      {membersModal && activeClass && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 100, display: 'grid', placeItems: 'center', padding: '20px' }}
          onClick={() => setMembersModal(false)}
        >
          <div
            className="studio-card"
            style={{ width: '100%', maxWidth: '480px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px' }}>{activeClass.name} — A’zolar</h3>
              <button className="btn-ghost" style={{ padding: '6px' }} onClick={() => setMembersModal(false)}>
                <X size={16} />
              </button>
            </div>

            {canManage && (
              <div style={{ display: 'flex', gap: '8px' }}>
                <select
                  className="studio-input"
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                >
                  <option value="">O‘quvchini tanlang...</option>
                  {allStudents
                    .filter((st) => !activeClass.members.some((m: any) => m.id === st.id))
                    .map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.fullName} (@{st.login})
                      </option>
                    ))}
                </select>
                <button className="btn-sandy" onClick={addMember} disabled={!selectedStudentId}>
                  <UserPlus size={14} /> Qo‘shish
                </button>
              </div>
            )}

            <div style={{ maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {activeClass.members.map((m: any) => (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    background: 'var(--ebony-deep)',
                    border: '1px solid var(--ebony-border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{m.fullName}</div>
                    <div style={{ fontSize: '11.5px', color: 'var(--ink-subtle)' }}>@{m.login} · {m.xp} XP</div>
                  </div>
                  {canManage && (
                    <button className="btn-ghost" style={{ padding: '5px 8px', color: 'var(--err)' }} onClick={() => removeMember(m.id)}>
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
