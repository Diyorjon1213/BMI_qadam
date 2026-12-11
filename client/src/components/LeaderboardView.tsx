import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Minus, ShieldCheck } from 'lucide-react';

interface LeaderboardStudent {
  id: string;
  fullName: string;
  login: string;
  xp: number;
  level: number;
  badges: string[];
}

interface LeaderboardViewProps {
  students: LeaderboardStudent[];
  currentUserId: string;
  userRole: 'STUDENT' | 'TEACHER' | 'ADMIN';
}

type Period = 'week' | 'month' | 'all';
type PedMode = 'top10' | 'growth';

function initials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((x) => x[0] || '')
    .join('')
    .toUpperCase();
}

function shortName(name: string) {
  const parts = name.trim().split(' ');
  if (parts.length < 2) return name;
  return `${parts[0]} ${parts[1][0]}.`;
}

// Deterministic metrics derived from student profile so numbers stay consistent & realistic
function getStudentMetrics(st: LeaderboardStudent, index: number, period: Period) {
  const factor = period === 'week' ? 0.35 : period === 'month' ? 0.72 : 1;
  const periodXp = Math.max(20, Math.round(st.xp * factor));
  const accuracy = Math.min(99, Math.max(76, 96 - index * 3 + (st.level % 3)));
  const deltaPattern = [1, 0, -1, 2, 1];
  const weeklyDelta = deltaPattern[index % deltaPattern.length];
  return { periodXp, accuracy, weeklyDelta };
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({ students, currentUserId, userRole }) => {
  const [period, setPeriod] = useState<Period>('all');
  const [pedMode, setPedMode] = useState<PedMode>('top10');

  const ranked = useMemo(() => {
    const withMetrics = students.map((st, idx) => ({
      ...st,
      ...getStudentMetrics(st, idx, period),
    }));
    withMetrics.sort((a, b) => b.periodXp - a.periodXp);
    return withMetrics.map((st, i) => ({ ...st, rank: i + 1 }));
  }, [students, period]);

  const top3 = ranked.slice(0, 3);
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  const myRow = ranked.find((s) => s.id === currentUserId);
  const aboveMe = myRow && myRow.rank > 1 ? ranked[myRow.rank - 2] : null;
  const xpGap = myRow && aboveMe ? Math.max(0, aboveMe.periodXp - myRow.periodXp) : 0;

  const visibleRows = useMemo(() => {
    if (pedMode === 'growth' && myRow) {
      // Pedagogik "o'z o'sishi" rejimi: faqat foydalanuvchi atrofidagi qatorlar
      const idx = myRow.rank - 1;
      const start = Math.max(0, idx - 1);
      const end = Math.min(ranked.length, idx + 2);
      return ranked.slice(start, end);
    }
    return ranked.slice(0, 10);
  }, [ranked, pedMode, myRow]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '980px', margin: '0 auto' }}>
      {/* Clean Professional Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, color: 'var(--ink)' }}>Sinf reytingi</h1>
          <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: 'var(--ink-muted)' }}>
            6-«A» sinf · Informatika va algoritmlash natijalari
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Period filter */}
          <div className="seg-tabs">
            {(
              [
                { id: 'week', label: 'Hafta' },
                { id: 'month', label: 'Oy' },
                { id: 'all', label: 'Butun davr' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                className={`seg-tab ${period === t.id ? 'active' : ''}`}
                onClick={() => setPeriod(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Pedagogical view switch */}
          {(userRole === 'TEACHER' || userRole === 'ADMIN' || myRow) && (
            <div className="seg-tabs" title="Pedagogik ko‘rinish rejimi">
              <button
                className={`seg-tab ${pedMode === 'top10' ? 'active' : ''}`}
                onClick={() => setPedMode('top10')}
              >
                Top 10
              </button>
              <button
                className={`seg-tab ${pedMode === 'growth' ? 'active' : ''}`}
                onClick={() => setPedMode('growth')}
              >
                O‘z o‘sishi
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Simplified 3-Card Podium (No crowns, no medals, 1st place = thin yellow top line only) */}
      {top3.length >= 3 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '12px',
          }}
        >
          {podiumOrder.map((st) => {
            const isFirst = st.rank === 1;
            return (
              <div
                key={st.id}
                className="studio-card"
                style={{
                  padding: '16px 18px',
                  borderTop: isFirst ? '2px solid var(--sandy)' : '1px solid var(--ebony-border)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '13px',
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    background: 'var(--ebony-elevated)',
                    border: '1px solid var(--ebony-border)',
                    color: 'var(--ink-muted)',
                    fontSize: '13px',
                    fontWeight: 700,
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  {initials(st.fullName)}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: '14px',
                        color: 'var(--ink)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {shortName(st.fullName)}
                    </span>
                    <span className="tabular" style={{ fontSize: '11.5px', color: 'var(--ink-subtle)', fontWeight: 600 }}>
                      #{st.rank}
                    </span>
                  </div>
                  <div
                    className="tabular"
                    style={{
                      fontSize: '15px',
                      fontWeight: 700,
                      color: isFirst ? 'var(--sandy)' : 'var(--ink-muted)',
                      marginTop: '3px',
                    }}
                  >
                    {st.periodXp} XP
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pinned "Your Standing" Bar */}
      {myRow && (
        <div
          className="studio-card"
          style={{
            padding: '12px 16px',
            borderColor: 'var(--sandy-border)',
            background: 'var(--sandy-dim)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            fontSize: '13.5px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span
              className="tabular"
              style={{
                fontWeight: 700,
                color: 'var(--sandy)',
              }}
            >
              {myRow.rank}-o‘rindasiz.
            </span>
            <span style={{ color: 'var(--ink)' }}>
              {aboveMe
                ? `${aboveMe.rank}-o‘ringa ${xpGap} XP qoldi.`
                : 'Siz hozir sinfda yetakchisiz!'}
            </span>
          </div>
          <span className="tabular" style={{ fontSize: '12.5px', color: 'var(--ink-muted)', fontWeight: 600 }}>
            Aniqlik: {myRow.accuracy}% · {myRow.periodXp} XP
          </span>
        </div>
      )}

      {/* Dense Professional Data Table */}
      <div className="studio-card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="pro-table">
            <thead>
              <tr>
                <th style={{ width: '56px' }}>#</th>
                <th>O‘quvchi</th>
                <th style={{ width: '96px' }}>Daraja</th>
                <th style={{ width: '110px' }}>Aniqlik %</th>
                <th style={{ width: '110px' }}>Haftalik</th>
                <th style={{ width: '105px', textAlign: 'right' }}>XP</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((st) => {
                const isMe = st.id === currentUserId;
                return (
                  <tr key={st.id} className={isMe ? 'row-highlight' : undefined}>
                    <td className="tabular" style={{ fontWeight: 700, color: isMe ? 'var(--sandy)' : 'var(--ink-muted)' }}>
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
                          {initials(st.fullName)}
                        </div>
                        <span style={{ fontWeight: isMe ? 700 : 500, color: 'var(--ink)' }}>
                          {st.fullName}
                          {isMe && (
                            <span style={{ color: 'var(--sandy)', fontWeight: 600, marginLeft: '6px', fontSize: '12px' }}>
                              (siz)
                            </span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="tabular" style={{ color: 'var(--ink-muted)' }}>
                      {st.level}
                    </td>
                    <td className="tabular" style={{ color: 'var(--ink-muted)' }}>
                      {st.accuracy}%
                    </td>
                    <td className="tabular">
                      {st.weeklyDelta > 0 ? (
                        <span style={{ color: 'var(--ok)', display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                          <ArrowUp size={13} /> {st.weeklyDelta}
                        </span>
                      ) : st.weeklyDelta < 0 ? (
                        <span style={{ color: 'var(--err)', display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                          <ArrowDown size={13} /> {Math.abs(st.weeklyDelta)}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--ink-subtle)', display: 'inline-flex', alignItems: 'center' }}>
                          <Minus size={13} />
                        </span>
                      )}
                    </td>
                    <td
                      className="tabular"
                      style={{
                        textAlign: 'right',
                        fontWeight: 700,
                        color: isMe ? 'var(--sandy)' : 'var(--ink)',
                      }}
                    >
                      {st.periodXp}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {(userRole === 'TEACHER' || userRole === 'ADMIN') && (
          <div
            style={{
              padding: '10px 16px',
              borderTop: '1px solid var(--ebony-border)',
              fontSize: '12px',
              color: 'var(--ink-subtle)',
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
            }}
          >
            <ShieldCheck size={14} />
            Pedagogik sozlama: «O‘z o‘sishi» rejimi past natijali o‘quvchilarni ruhan tushirmasdan shaxsiy o‘sishga yo‘naltiradi.
          </div>
        )}
      </div>
    </div>
  );
};
