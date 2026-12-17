import React, { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, RotateCcw, Star, XCircle } from 'lucide-react';
import { apiFetch } from '../api';

interface DetailedItem {
  questionId: string;
  question: string;
  topic: string;
  selectedIndex: number;
  correctIndex: number;
  correctAnswer: string;
  isCorrect: boolean;
}

export const AssessmentView: React.FC = () => {
  const [mode, setMode] = useState<'TOPIC' | 'PRE' | 'POST' | 'SURVEY'>('TOPIC');
  const [topics, setTopics] = useState<{ topic: string; count: number }[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>('ALL');
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [myData, setMyData] = useState<any>(null);
  const [submissionResult, setSubmissionResult] = useState<{
    score: number;
    correctCnt: number;
    totalCnt: number;
    xpEarned?: number;
    detailedResults: DetailedItem[];
  } | null>(null);
  const [surveyDone, setSurveyDone] = useState('');

  // Likert 1..5
  const [interest, setInterest] = useState(5);
  const [clarity, setClarity] = useState(5);
  const [usability, setUsability] = useState(5);
  const [comment, setComment] = useState('');

  const loadMeta = async () => {
    const [my, tps] = await Promise.all([
      apiFetch('/api/assessments/my'),
      apiFetch<{ topic: string; count: number }[]>('/api/assessments/topics'),
    ]);
    setMyData(my);
    setTopics(tps);
    if (tps.length > 0 && selectedTopic === 'ALL') {
      setSelectedTopic(tps[0].topic);
    }
  };

  useEffect(() => {
    loadMeta();
  }, []);

  useEffect(() => {
    if (mode === 'SURVEY') return;
    setAnswers({});
    setSubmissionResult(null);
    const query =
      mode === 'TOPIC'
        ? `/api/assessments/questions?topic=${encodeURIComponent(selectedTopic)}`
        : `/api/assessments/questions?type=${mode}`;
    apiFetch<any[]>(query).then(setQuestions).catch(() => {});
  }, [mode, selectedTopic]);

  const submitTest = async () => {
    const payloadAnswers = questions.map((q) => ({
      questionId: q.id,
      selectedIndex: answers[q.id] !== undefined ? answers[q.id] : -1,
    }));
    const res = await apiFetch('/api/assessments/submit', {
      method: 'POST',
      body: JSON.stringify({
        testType: mode,
        topic: mode === 'TOPIC' ? selectedTopic : undefined,
        answers: payloadAnswers,
      }),
    });
    setSubmissionResult({
      score: res.score,
      correctCnt: res.correctCnt,
      totalCnt: res.totalCnt,
      xpEarned: res.xpEarned,
      detailedResults: res.detailedResults || [],
    });
    loadMeta();
  };

  const submitSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/survey', {
      method: 'POST',
      body: JSON.stringify({ interest, clarity, usability, comment }),
    });
    setSurveyDone('So‘rovnoma javoblaringiz saqlandi. Rahmat!');
    setComment('');
    loadMeta();
  };

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Mode Selector */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div className="seg-tabs">
          <button className={`seg-tab ${mode === 'TOPIC' ? 'active' : ''}`} onClick={() => setMode('TOPIC')}>
            Mavzuli testlar
          </button>
          <button className={`seg-tab ${mode === 'PRE' ? 'active' : ''}`} onClick={() => setMode('PRE')}>
            Kirish testi {myData?.pre ? `(${myData.pre.score}%)` : ''}
          </button>
          <button className={`seg-tab ${mode === 'POST' ? 'active' : ''}`} onClick={() => setMode('POST')}>
            Yakuniy test {myData?.post ? `(${myData.post.score}%)` : ''}
          </button>
          <button className={`seg-tab ${mode === 'SURVEY' ? 'active' : ''}`} onClick={() => setMode('SURVEY')}>
            So‘rovnoma {myData?.survey ? '✓' : ''}
          </button>
        </div>

        {mode !== 'SURVEY' && questions.length > 0 && !submissionResult && (
          <span className="pill pill-muted tabular">
            Belgilangan: {answeredCount} / {questions.length}
          </span>
        )}
      </div>

      {/* Topic Selector Pills for Topic Mode */}
      {mode === 'TOPIC' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {topics.map((t) => (
            <button
              key={t.topic}
              onClick={() => setSelectedTopic(t.topic)}
              className={selectedTopic === t.topic ? 'btn-sandy' : 'btn-ghost'}
              style={{ padding: '7px 13px', fontSize: '12.5px' }}
            >
              {t.topic} <span className="tabular" style={{ opacity: 0.8 }}>({t.count})</span>
            </button>
          ))}
        </div>
      )}

      {/* Detailed Result Summary */}
      {submissionResult && mode !== 'SURVEY' && (
        <div className="studio-card" style={{ padding: '20px', borderTop: `3px solid ${submissionResult.score >= 70 ? 'var(--ok)' : 'var(--sandy)'}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>TEST NATIJASI</div>
              <div className="tabular" style={{ fontSize: '28px', fontWeight: 800, color: submissionResult.score >= 70 ? 'var(--ok)' : 'var(--sandy)' }}>
                {submissionResult.score}% ({submissionResult.correctCnt} / {submissionResult.totalCnt})
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              {submissionResult.xpEarned ? <span className="pill pill-sandy tabular">+{submissionResult.xpEarned} XP</span> : null}
              <button
                className="btn-ghost"
                onClick={() => {
                  setAnswers({});
                  setSubmissionResult(null);
                }}
              >
                <RotateCcw size={14} /> Qayta ishlash
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {submissionResult.detailedResults.map((d, idx) => (
              <div
                key={d.questionId}
                style={{
                  padding: '10px 12px',
                  borderRadius: '9px',
                  background: d.isCorrect ? 'var(--ok-bg)' : 'var(--err-bg)',
                  border: `1px solid ${d.isCorrect ? 'rgba(52,211,153,0.35)' : 'rgba(248,113,113,0.35)'}`,
                  fontSize: '13px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 600 }}>
                  {d.isCorrect ? <CheckCircle2 size={15} color="var(--ok)" /> : <XCircle size={15} color="var(--err)" />}
                  <span>
                    {idx + 1}. {d.question}
                  </span>
                </div>
                {!d.isCorrect && (
                  <div style={{ marginTop: '5px', marginLeft: '22px', fontSize: '12.5px', color: 'var(--ink)' }}>
                    To‘g‘ri javob: <strong>{d.correctAnswer}</strong>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Questions List */}
      {mode !== 'SURVEY' && !submissionResult && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {questions.map((q, qIdx) => (
            <div key={q.id} className="studio-card" style={{ padding: '18px' }}>
              <div style={{ fontSize: '11.5px', color: 'var(--ink-subtle)', fontWeight: 600, marginBottom: '6px' }}>
                {qIdx + 1}-savol · {q.topic}
              </div>
              <div style={{ fontWeight: 600, fontSize: '15px', marginBottom: '12px' }}>{q.question}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                {q.options.map((opt: string, optIdx: number) => {
                  const picked = answers[q.id] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      style={{
                        textAlign: 'left',
                        padding: '10px 13px',
                        borderRadius: '9px',
                        background: picked ? 'var(--sandy-dim)' : 'var(--ebony-deep)',
                        border: `1.5px solid ${picked ? 'var(--sandy)' : 'var(--ebony-border)'}`,
                        color: 'var(--ink)',
                        fontSize: '13.5px',
                        fontWeight: picked ? 600 : 400,
                      }}
                    >
                      <strong>{String.fromCharCode(65 + optIdx)})</strong> {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {questions.length > 0 && (
            <button
              className="btn-sandy"
              style={{ alignSelf: 'flex-end', padding: '10px 22px' }}
              onClick={submitTest}
              disabled={answeredCount < questions.length}
            >
              <ClipboardCheck size={16} /> Tekshirish ({answeredCount}/{questions.length})
            </button>
          )}
        </div>
      )}

      {/* Likert Survey */}
      {mode === 'SURVEY' && (
        <form onSubmit={submitSurvey} className="studio-card" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {surveyDone && (
            <div className="pill pill-ok" style={{ alignSelf: 'flex-start', padding: '8px 12px' }}>
              <CheckCircle2 size={15} /> {surveyDone}
            </div>
          )}
          <div style={{ fontSize: '14px', color: 'var(--ink-muted)' }}>
            Platformani 1 (past) dan 5 (a’lo) gacha baholang:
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

          <textarea
            className="studio-input"
            rows={3}
            placeholder="Taklif yoki fikringiz (ixtiyoriy)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />

          <button type="submit" className="btn-sandy" style={{ alignSelf: 'flex-start' }}>
            So‘rovnomani yuborish
          </button>
        </form>
      )}
    </div>
  );
};
