import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Minus,
  Search,
} from 'lucide-react';
import { apiFetch, getToken } from '../api';

function getInitials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();
}

export const TeacherPanel: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'students' | 'submissions' | 'effectiveness'>('students');
  const [eff, setEff] = useState<any>(null);
  const [includeDemo, setIncludeDemo] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'HIGH' | 'NEED_HELP'>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editScore, setEditScore] = useState(100);
  const [editNote, setEditNote] = useState('');
  const [expandedSub, setExpandedSub] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/teacher/dashboard');
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (activeTab === 'effectiveness') {
      apiFetch(`/api/analytics/effectiveness?includeDemo=${includeDemo}`).then(setEff).catch(() => {});
    }
  }, [activeTab, includeDemo]);

  const downloadCsv = async (anonymous: boolean) => {
    const token = getToken();
    const res = await fetch(`/api/analytics/export.csv?anonymous=${anonymous}&includeDemo=${includeDemo}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qadam_natijalar_${anonymous ? 'anonim' : 'toliq'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveGrade = async (assessmentId: string) => {
    await apiFetch(`/api/teacher/assessments/${assessmentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ score: editScore, teacherNote: editNote }),
    });
    setEditingId(null);
    load();
  };

  if (loading) {
    return (
      <div className="studio-card" style={{ padding: '36px', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '14px' }}>
        O‘qituvchi tahlil ma’lumotlari yuklanmoqda...
      </div>
    );
  }

  if (!data) return null;

  const primaryClass = data.classes[0];
  const students: any[] = primaryClass?.students || [];
  const sortedStudents = [...students]
    .sort((a, b) => b.avgScore - a.avgScore || b.xp - a.xp)
    .map((st, idx) => ({ ...st, rank: idx + 1 }));

  const filteredStudents = sortedStudents
    .filter((st) => st.fullName.toLowerCase().includes(search.toLowerCase()))
    .filter((st) => {
      if (filterStatus === 'HIGH') return st.avgScore >= 85;
      if (filterStatus === 'NEED_HELP') return st.avgScore < 75;
      return true;
    });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1160px', margin: '0 auto' }}>
      {/* Clean Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, color: 'var(--ink)' }}>O‘qituvchi nazorat paneli</h1>
          <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: 'var(--ink-muted)' }}>
            {primaryClass?.name || 'Barcha sinflar'} · O‘quv yili {primaryClass?.academicYr || '2026–2027'}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div className="seg-tabs">
            <button
              className={`seg-tab ${activeTab === 'students' ? 'active' : ''}`}
              onClick={() => setActiveTab('students')}
            >
              O‘quvchilar reytingi ({students.length})
            </button>
            <button
              className={`seg-tab ${activeTab === 'submissions' ? 'active' : ''}`}
              onClick={() => setActiveTab('submissions')}
            >
              Topshirilgan ishlar ({data.recentSubmissions.length})
            </button>
            <button
              className={`seg-tab ${activeTab === 'effectiveness' ? 'active' : ''}`}
              onClick={() => setActiveTab('effectiveness')}
            >
              Samaradorlik (Pre/Post)
            </button>
          </div>
        </div>
      </div>

      {/* Minimalist KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
        {[
          { label: 'Jami o‘quvchilar', value: data.stats.totalStudents, note: 'Faol ro‘yxatda' },
          { label: 'Topshirilgan ishlar', value: data.stats.totalSubmissions, note: 'Avtomatik tekshirilgan' },
          { label: 'Sinf o‘rtacha balli', value: `${data.stats.avgScore}%`, note: '+6% bu hafta', accent: true },
          { label: 'Yordam kerak', value: students.filter((s) => s.avgScore < 75).length, note: '75% dan past natija' },
        ].map((kpi, i) => (
          <div
            key={i}
            className="studio-card"
            style={{
              padding: '16px 18px',
              borderTop: kpi.accent ? '2px solid var(--sandy)' : '1px solid var(--ebony-border)',
            }}
          >
            <div style={{ fontSize: '12px', color: 'var(--ink-muted)', fontWeight: 500 }}>{kpi.label}</div>
            <div
              className="tabular"
              style={{
                fontSize: '26px',
                fontWeight: 700,
                color: kpi.accent ? 'var(--sandy)' : 'var(--ink)',
                margin: '6px 0 4px',
                lineHeight: 1.1,
              }}
            >
              {kpi.value}
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--ink-subtle)' }}>{kpi.note}</div>
          </div>
        ))}
      </div>

      {/* TAB 1: Student Ranking Table + Competency Summary */}
      {activeTab === 'students' && (
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.65fr) minmax(280px, 0.75fr)', gap: '16px', alignItems: 'start' }}>
        {/* Professional Dense Class Ranking Table */}
        <div className="studio-card" style={{ overflow: 'hidden' }}>
          <div
            style={{
              padding: '14px 16px',
              borderBottom: '1px solid var(--ebony-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '15.5px', fontWeight: 600 }}>O‘quvchilar reytingi va o‘zlashtirish</h2>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative' }}>
                <Search
                  size={13}
                  style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-subtle)' }}
                />
                <input
                  className="studio-input"
                  style={{ padding: '6px 10px 6px 28px', width: '165px', fontSize: '12.5px' }}
                  placeholder="Qidirish..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="seg-tabs">
                {(
                  [
                    { id: 'ALL', label: 'Barchasi' },
                    { id: 'HIGH', label: 'A’lo' },
                    { id: 'NEED_HELP', label: 'Yordam kerak' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    className={`seg-tab ${filterStatus === f.id ? 'active' : ''}`}
                    style={{ padding: '5px 9px', fontSize: '12px' }}
                    onClick={() => setFilterStatus(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="pro-table">
              <thead>
                <tr>
                  <th style={{ width: '48px' }}>#</th>
                  <th>O‘quvchi</th>
                  <th style={{ width: '80px' }}>Daraja</th>
                  <th style={{ width: '96px' }}>Aniqlik %</th>
                  <th style={{ width: '84px' }}>Ishlar</th>
                  <th style={{ width: '88px' }}>Haftalik</th>
                  <th style={{ width: '88px', textAlign: 'right' }}>XP</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st: any) => {
                  const isTop = st.rank === 1;
                  const needHelp = st.avgScore < 75;
                  return (
                    <tr key={st.id} className={isTop ? 'row-highlight' : undefined}>
                      <td className="tabular" style={{ fontWeight: 700, color: isTop ? 'var(--sandy)' : 'var(--ink-muted)' }}>
                        {st.rank}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              background: 'var(--ebony-elevated)',
                              border: '1px solid var(--ebony-border)',
                              color: 'var(--ink-muted)',
                              fontSize: '11px',
                              fontWeight: 700,
                              display: 'grid',
                              placeItems: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {getInitials(st.fullName)}
                          </div>
                          <span style={{ fontWeight: 500, color: 'var(--ink)', whiteSpace: 'nowrap' }}>{st.fullName}</span>
                        </div>
                      </td>
                      <td className="tabular" style={{ color: 'var(--ink-muted)' }}>
                        {st.level}
                      </td>
                      <td className="tabular">
                        <span
                          style={{
                            fontWeight: 600,
                            color: needHelp ? 'var(--err)' : st.avgScore >= 90 ? 'var(--ok)' : 'var(--ink)',
                          }}
                        >
                          {st.avgScore}%
                        </span>
                      </td>
                      <td className="tabular" style={{ color: 'var(--ink-muted)' }}>
                        {st.submissionsCount} ta
                      </td>
                      <td className="tabular">
                        {st.avgScore >= 85 ? (
                          <span style={{ color: 'var(--ok)', display: 'inline-flex', alignItems: 'center', gap: '2px', fontWeight: 600 }}>
                            <ArrowUp size={13} /> 1
                          </span>
                        ) : (
                          <span style={{ color: 'var(--ink-subtle)' }}>
                            <Minus size={13} />
                          </span>
                        )}
                      </td>
                      <td
                        className="tabular"
                        style={{ textAlign: 'right', fontWeight: 700, color: isTop ? 'var(--sandy)' : 'var(--ink)' }}
                      >
                        {st.xp}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Clean Algorithmic Competency Breakdown */}
        <div className="studio-card" style={{ padding: '18px' }}>
          <h2 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: 600 }}>Mavzular bo‘yicha o‘zlashtirish</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
            {[
              { name: 'Chiziqli algoritmlar', pct: 94 },
              { name: 'Takrorlanuvchi (Sikllar)', pct: 86 },
              { name: 'Tarmoqlanuvchi (Shartlar)', pct: 78 },
              { name: 'O‘zgaruvchilar', pct: 82 },
            ].map((skill, idx) => (
              <div key={idx}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '5px' }}>
                  <span style={{ color: 'var(--ink-muted)' }}>{skill.name}</span>
                  <span className="tabular" style={{ color: 'var(--ink)', fontWeight: 600 }}>
                    {skill.pct}%
                  </span>
                </div>
                <div style={{ height: '5px', background: 'var(--ebony-deep)', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${skill.pct}%`,
                      height: '100%',
                      background: idx === 0 ? 'var(--sandy)' : 'var(--ink-subtle)',
                      borderRadius: '999px',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      )}

      {/* TAB 2: Recent Submissions & Manual Grading */}
      {activeTab === 'submissions' && (
      <div className="studio-card" style={{ overflow: 'hidden' }}>
        <div
          style={{
            padding: '14px 16px',
            borderBottom: '1px solid var(--ebony-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '15.5px', fontWeight: 600 }}>Oxirgi yuborilgan ishlar</h2>
          <span className="pill pill-muted tabular">{data.recentSubmissions.length} ta yozuv</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {data.recentSubmissions.map((s: any, idx: number) => {
            const isOpen = expandedSub === s.id;
            return (
              <div
                key={s.id}
                style={{
                  padding: '13px 16px',
                  borderBottom: idx === data.recentSubmissions.length - 1 ? 'none' : '1px solid var(--ebony-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <span style={{ fontWeight: 600, fontSize: '14px' }}>{s.studentName}</span>
                    <span style={{ color: 'var(--ink-muted)', fontSize: '13px' }}> · {s.taskTitle}</span>
                    <span className="tabular" style={{ color: 'var(--ink-subtle)', fontSize: '12px', marginLeft: '8px' }}>
                      ({s.attempt}-urinish)
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className={`pill tabular ${s.score >= 70 ? 'pill-ok' : 'pill-err'}`}>{s.score} / 100</span>
                    <button
                      className="btn-ghost"
                      style={{ padding: '5px 10px', fontSize: '12px' }}
                      onClick={() => setExpandedSub(isOpen ? null : s.id)}
                    >
                      Kod {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>
                    {s.assessmentId && (
                      <button
                        className="btn-ghost"
                        style={{ padding: '5px 10px', fontSize: '12px' }}
                        onClick={() => {
                          setEditingId(editingId === s.assessmentId ? null : s.assessmentId);
                          setEditScore(s.score);
                          setEditNote(s.teacherNote || '');
                        }}
                      >
                        <Edit3 size={13} /> Baholash
                      </button>
                    )}
                  </div>
                </div>

                {s.teacherNote && (
                  <div style={{ fontSize: '12.5px', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={14} color="var(--ok)" /> O‘qituvchi izohi: {s.teacherNote}
                  </div>
                )}

                {isOpen && s.pseudocode && (
                  <pre
                    style={{
                      margin: 0,
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: 'var(--ebony-deep)',
                      border: '1px solid var(--ebony-border)',
                      fontSize: '12px',
                      color: 'var(--ink-muted)',
                      overflowX: 'auto',
                    }}
                  >
                    {s.pseudocode}
                  </pre>
                )}

                {editingId === s.assessmentId && (
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className="studio-input tabular"
                      style={{ width: '90px', padding: '7px 10px' }}
                      value={editScore}
                      onChange={(e) => setEditScore(Number(e.target.value))}
                    />
                    <input
                      className="studio-input"
                      style={{ flex: 1, minWidth: '200px', padding: '7px 12px' }}
                      placeholder="O‘quvchiga izoh yozing..."
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                    />
                    <button className="btn-sandy" style={{ padding: '7px 14px' }} onClick={() => saveGrade(s.assessmentId)}>
                      Saqlash
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* TAB 3: BMI 3-bob Effectiveness Analytics & CSV Export */}
      {activeTab === 'effectiveness' && eff && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '13px', color: 'var(--ink-muted)', cursor: 'pointer' }}>
              <input type="checkbox" checked={includeDemo} onChange={(e) => setIncludeDemo(e.target.checked)} />
              Demo (seed) ma’lumotlarni ham qo‘shib ko‘rsatish
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button className="btn-ghost" onClick={() => downloadCsv(false)}>
                <Download size={14} /> CSV eksport (To‘liq)
              </button>
              <button className="btn-sandy" onClick={() => downloadCsv(true)}>
                <Download size={14} /> CSV eksport (Anonim ID)
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '12px' }}>
            {[
              { label: 'Kirish testi (Pre-test)', value: `${eff.summary.preAvg}%`, note: `${eff.summary.preCount} ta natija` },
              { label: 'Yakuniy test (Post-test)', value: `${eff.summary.postAvg}%`, note: `${eff.summary.postCount} ta natija` },
              { label: 'Bilim o‘sish foizi', value: `${eff.summary.growthPct >= 0 ? '+' : ''}${eff.summary.growthPct}%`, note: 'Pre → Post dinamikasi', accent: true },
              { label: 'Likert (1–5) o‘rtacha', value: `${eff.summary.likert.interest} / ${eff.summary.likert.clarity} / ${eff.summary.likert.usability}`, note: `Qiziqish / Tushunarli / Qulay (${eff.summary.surveyCount})` },
            ].map((k, i) => (
              <div key={i} className="studio-card" style={{ padding: '15px 17px', borderTop: k.accent ? '2px solid var(--sandy)' : undefined }}>
                <div style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>{k.label}</div>
                <div className="tabular" style={{ fontSize: '23px', fontWeight: 700, color: k.accent ? 'var(--sandy)' : 'var(--ink)', margin: '5px 0 3px' }}>
                  {k.value}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--ink-subtle)' }}>{k.note}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(260px, 0.8fr)', gap: '16px', alignItems: 'start' }}>
            <div className="studio-card" style={{ overflow: 'hidden' }}>
              <div style={{ padding: '13px 16px', borderBottom: '1px solid var(--ebony-border)', fontWeight: 600, fontSize: '14.5px' }}>
                O‘quvchilar bo‘yicha Pre / Post o‘sish jadvali
              </div>
              <table className="pro-table">
                <thead>
                  <tr>
                    <th>ID / O‘quvchi</th>
                    <th>Pre-test</th>
                    <th>Post-test</th>
                    <th style={{ textAlign: 'right' }}>O‘sish</th>
                  </tr>
                </thead>
                <tbody>
                  {eff.students.map((st: any) => (
                    <tr key={st.id}>
                      <td>
                        <span className="font-mono" style={{ fontSize: '11.5px', color: 'var(--ink-subtle)', marginRight: '8px' }}>{st.anonId}</span>
                        <span style={{ fontWeight: 500 }}>{st.fullName}</span>
                      </td>
                      <td className="tabular">{st.preScore !== null ? `${st.preScore}%` : '—'}</td>
                      <td className="tabular">{st.postScore !== null ? `${st.postScore}%` : '—'}</td>
                      <td className="tabular" style={{ textAlign: 'right', fontWeight: 700, color: st.delta > 0 ? 'var(--ok)' : 'var(--ink-muted)' }}>
                        {st.delta !== null ? `${st.delta > 0 ? '+' : ''}${st.delta}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="studio-card" style={{ padding: '16px' }}>
              <div style={{ fontWeight: 600, fontSize: '14.5px', marginBottom: '12px' }}>Eng ko‘p xato qilingan topshiriqlar</div>
              {eff.hardestTasks.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--ink-muted)' }}>Hali yetarli real topshirish yo‘q.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {eff.hardestTasks.map((t: any, i: number) => (
                    <div key={i}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '4px' }}>
                        <span>{t.title}</span>
                        <span className="tabular" style={{ fontWeight: 700 }}>{t.avgScore}%</span>
                      </div>
                      <div style={{ height: '5px', background: 'var(--ebony-deep)', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{ width: `${t.avgScore}%`, height: '100%', background: t.avgScore < 70 ? 'var(--err)' : 'var(--sandy)' }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
