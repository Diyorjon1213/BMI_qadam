import React, { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Star } from 'lucide-react';
import { apiFetch } from '../api';

export const AssessmentView: React.FC = () => {
  const [tab, setTab] = useState<'PRE' | 'POST' | 'SURVEY'>('PRE');
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [myData, setMyData] = useState<any>(null);
  const [resultMsg, setResultMsg] = useState('');

  // Likert 1..5
  const [interest, setInterest] = useState(5);
  const [clarity, setClarity] = useState(5);
  const [usability, setUsability] = useState(5);
  const [comment, setComment] = useState('');

  const loadMy = async () => {
    const d = await apiFetch('/api/assessments/my');
    setMyData(d);
  };

  useEffect(() => {
    loadMy();
  }, []);

  useEffect(() => {
    if (tab === 'PRE' || tab === 'POST') {
      setAnswers({});
      setResultMsg('');
      apiFetch<any[]>(`/api/assessments/questions?type=${tab}`).then(setQuestions).catch(() => {});
    }
  }, [tab]);

  const submitTest = async () => {
    const arr = questions.map((_, idx) => (answers[idx] !== undefined ? answers[idx] : -1));
    const res = await apiFetch('/api/assessments/submit', {
      method: 'POST',
      body: JSON.stringify({ testType: tab, answers: arr }),
    });
    setResultMsg(`Natijangiz saqlandi: ${res.score}% (${res.correctCnt} / ${res.totalCnt} to‘g‘ri javob)`);
    loadMy();
  };

  const submitSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/survey', {
      method: 'POST',
      body: JSON.stringify({ interest, clarity, usability, comment }),
    });
    setResultMsg('So‘rovnoma javoblaringiz muvaffaqiyatli saqlandi. Rahmat!');
    setComment('');
    loadMy();
  };

  return (
    <div style={{ maxWidth: '860px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700 }}>Testlar va So‘rovnoma</h1>
          <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: 'var(--ink-muted)' }}>
            Bilim darajangizni aniqlash (Pre-test / Post-test) va platforma qulayligini baholash.
          </p>
        </div>

        <div className="seg-tabs">
          <button className={`seg-tab ${tab === 'PRE' ? 'active' : ''}`} onClick={() => setTab('PRE')}>
            Kirish testi {myData?.pre ? `(${myData.pre.score}%)` : ''}
          </button>
          <button className={`seg-tab ${tab === 'POST' ? 'active' : ''}`} onClick={() => setTab('POST')}>
            Yakuniy test {myData?.post ? `(${myData.post.score}%)` : ''}
          </button>
          <button className={`seg-tab ${tab === 'SURVEY' ? 'active' : ''}`} onClick={() => setTab('SURVEY')}>
            So‘rovnoma {myData?.survey ? '✓' : ''}
          </button>
        </div>
      </div>

      {resultMsg && (
        <div className="studio-card" style={{ padding: '14px 16px', borderColor: 'var(--ok)', background: 'var(--ok-bg)', display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 600 }}>
          <CheckCircle2 size={18} color="var(--ok)" /> {resultMsg}
        </div>
      )}

      {(tab === 'PRE' || tab === 'POST') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {questions.map((q, qIdx) => (
            <div key={q.id} className="studio-card" style={{ padding: '18px' }}>
              <div style={{ fontSize: '11.5px', color: 'var(--ink-subtle)', fontWeight: 600, marginBottom: '6px' }}>
                {qIdx + 1}-savol · {q.topic}
              </div>
              <div style={{ fontWeight: 600, fontSize: '15px', marginBottom: '12px' }}>{q.question}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {q.options.map((opt: string, optIdx: number) => {
                  const picked = answers[qIdx] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                      style={{
                        textAlign: 'left',
                        padding: '10px 13px',
                        borderRadius: '9px',
                        background: picked ? 'var(--sandy-dim)' : 'var(--ebony-deep)',
                        border: `1px solid ${picked ? 'var(--sandy)' : 'var(--ebony-border)'}`,
                        color: 'var(--ink)',
                        fontSize: '13.5px',
                        fontWeight: picked ? 600 : 400,
                      }}
                    >
                      {String.fromCharCode(65 + optIdx)}) {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {questions.length > 0 && (
            <button
              className="btn-sandy"
              style={{ alignSelf: 'flex-end', padding: '10px 20px' }}
              onClick={submitTest}
              disabled={Object.keys(answers).length < questions.length}
            >
              <ClipboardCheck size={16} /> Testni yakunlash
            </button>
          )}
        </div>
      )}

      {tab === 'SURVEY' && (
        <form onSubmit={submitSurvey} className="studio-card" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ fontSize: '14px', color: 'var(--ink-muted)' }}>
            Har bir mezonni 1 (past) dan 5 (juda yuqori) gacha baholang (Likert shkalasi):
          </div>

          {[
            { label: 'Dasturlashga bo‘lgan qiziqishim ortdi', val: interest, set: setInterest },
            { label: 'Mavzular va topshiriqlar tushunarli berilgan', val: clarity, set: setClarity },
            { label: 'Platforma interfeysi va blok muharriri qulay', val: usability, set: setUsability },
          ].map((item, idx) => (
            <div key={idx}>
              <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '8px' }}>{item.label}</div>
              <div style={{ display: 'flex', gap: '8px' }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => item.set(n)}
                    className={item.val === n ? 'btn-sandy' : 'btn-ghost'}
                    style={{ minWidth: '46px', justifyContent: 'center' }}
                  >
                    <Star size={13} fill={item.val === n ? 'currentColor' : 'none'} /> {n}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div>
            <label style={{ display: 'block', fontSize: '12.5px', color: 'var(--ink-muted)', marginBottom: '6px' }}>
              Taklif yoki fikringiz (ixtiyoriy)
            </label>
            <textarea
              className="studio-input"
              rows={3}
              placeholder="Platformada nima eng ko‘p yoqdi?"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          <button type="submit" className="btn-sandy" style={{ alignSelf: 'flex-start' }}>
            So‘rovnomani yuborish
          </button>
        </form>
      )}
    </div>
  );
};
