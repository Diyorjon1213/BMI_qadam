import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  Play,
  PlayCircle,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  AlertCircle,
} from 'lucide-react';
import { LessonItem, SubmissionResult, TaskItem } from '../types';
import { ScratchEditor } from './ScratchEditor';
import { StageCanvas } from './StageCanvas';
import { AiMentorPanel } from './AiMentorPanel';
import { createInitialSpriteState, RunBehavior, runWorkspaceScript, SpriteState } from '../scratch/runtime';
import { apiFetch } from '../api';

interface StudioViewProps {
  task?: TaskItem;
  lesson?: LessonItem;
  sandboxMode?: boolean;
  onBack?: () => void;
  onOpenVideo?: (lesson: LessonItem) => void;
  onXpUpdate: (xp: number, level: number) => void;
}

export const StudioView: React.FC<StudioViewProps> = ({
  task,
  lesson,
  sandboxMode = false,
  onBack,
  onOpenVideo,
  onXpUpdate,
}) => {
  const [workspaceJson, setWorkspaceJson] = useState<any>({});
  const [pseudocode, setPseudocode] = useState<string>('');
  const [sprite, setSprite] = useState<SpriteState>(() => createInitialSpriteState());
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [attempt, setAttempt] = useState(1);
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [lastBehavior, setLastBehavior] = useState<RunBehavior | null>(null);
  const [projectTitle, setProjectTitle] = useState('Mening ijodiy loyiham');
  const [saveNotice, setSaveNotice] = useState('');
  const runSignal = useRef({ cancelled: false });

  const handleRun = async () => {
    runSignal.current.cancelled = true;
    const signal = { cancelled: false };
    runSignal.current = signal;
    setRunning(true);

    const init = createInitialSpriteState();
    setSprite(init);
    const { behavior } = await runWorkspaceScript(workspaceJson, init, setSprite, signal);
    setLastBehavior(behavior);
    setRunning(false);
  };

  const handleStop = () => {
    runSignal.current.cancelled = true;
    setRunning(false);
  };

  const handleReset = () => {
    handleStop();
    setSprite(createInitialSpriteState());
  };

  const handleSubmit = async () => {
    if (!task) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<SubmissionResult>(`/api/tasks/${task.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          workspace: workspaceJson,
          pseudocode,
          behavior: lastBehavior || {},
        }),
      });
      setResult(res);
      setAttempt(res.attempt + 1);
      onXpUpdate(res.userXp, res.userLevel);
    } catch (e: any) {
      alert(e.message || 'Yuborishda xatolik');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSandbox = async () => {
    try {
      await apiFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({ title: projectTitle, workspace: workspaceJson }),
      });
      setSaveNotice('Loyiha serverga saqlandi!');
      setTimeout(() => setSaveNotice(''), 2500);
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Top Studio Header */}
      <div
        className="studio-card"
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {onBack && (
            <button className="btn-ghost" onClick={onBack} style={{ padding: '7px 12px' }}>
              <ArrowLeft size={15} /> Kurslarga qaytish
            </button>
          )}
          <div>
            <div style={{ fontSize: '12px', color: 'var(--sandy)', fontWeight: 700, textTransform: 'uppercase' }}>
              {sandboxMode ? 'ERKIN IJODIY STUDIYA' : lesson?.title || 'AMALIY TOPSHIRIQ'}
            </div>
            {sandboxMode ? (
              <input
                className="studio-input"
                style={{ padding: '4px 10px', marginTop: '3px', width: '260px', fontWeight: 700 }}
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
              />
            ) : (
              <h2 style={{ margin: '2px 0 0', fontSize: '19px' }}>{task?.title}</h2>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {lesson && onOpenVideo && (
            <button className="btn-outline-sandy" onClick={() => onOpenVideo(lesson)}>
              <PlayCircle size={15} /> Video darslik
            </button>
          )}
          <button className="btn-sandy" onClick={handleRun} disabled={running}>
            <Play size={15} /> {running ? 'Ishlamoqda...' : 'Ishga tushirish'}
          </button>
          {running && (
            <button className="btn-ghost" onClick={handleStop}>
              <Square size={14} /> To‘xtatish
            </button>
          )}
          <button className="btn-ghost" onClick={handleReset}>
            <RotateCcw size={14} /> Qayta
          </button>
          {sandboxMode ? (
            <button className="btn-outline-sandy" onClick={handleSaveSandbox}>
              Saqlash
            </button>
          ) : (
            <button
              className="btn-sandy"
              style={{ background: 'var(--ok)', borderColor: 'var(--ok)', color: '#0f1117' }}
              onClick={handleSubmit}
              disabled={submitting}
            >
              <Send size={15} /> {submitting ? 'Tekshirilmoqda...' : 'Tekshirishga yuborish'}
            </button>
          )}
        </div>
      </div>

      {saveNotice && (
        <div className="pill pill-ok" style={{ alignSelf: 'flex-end', padding: '8px 14px' }}>
          <CheckCircle2 size={15} /> {saveNotice}
        </div>
      )}

      {/* Main 3-Column Studio Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: sandboxMode ? 'minmax(0, 1.5fr) minmax(340px, 0.9fr)' : '310px minmax(0, 1.35fr) 390px',
          gap: '14px',
          alignItems: 'start',
        }}
      >
        {/* Left Column: Task Guide + AI Mentor */}
        {!sandboxMode && task && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="studio-card" style={{ padding: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span className="pill pill-sandy">{task.difficulty}</span>
                <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--sandy)' }}>+{task.xpReward} XP</span>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '13.5px', lineHeight: 1.55, color: 'var(--ink)' }}>
                {task.statement}
              </p>

              <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--sandy)', marginBottom: '6px' }}>
                QADAM-BAQADAM YO‘RIQNOMA
              </div>
              <ol style={{ margin: '0 0 12px', paddingLeft: '18px', fontSize: '12.5px', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
                {task.steps.map((s, idx) => (
                  <li key={idx} style={{ marginBottom: '4px' }}>
                    {s}
                  </li>
                ))}
              </ol>

              <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--sandy)', marginBottom: '6px' }}>
                BAHOLASH MEZONLARI
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {task.rules.map((r) => {
                  const isPassed = result?.feedback.passedRules.includes(r.label);
                  return (
                    <div
                      key={r.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '7px',
                        fontSize: '12.5px',
                        padding: '6px 8px',
                        borderRadius: '7px',
                        background: isPassed ? 'var(--ok-bg)' : 'var(--ebony-deep)',
                        border: `1px solid ${isPassed ? 'rgba(74,222,128,0.4)' : 'var(--ebony-border)'}`,
                        color: isPassed ? 'var(--ok)' : 'var(--ink-muted)',
                      }}
                    >
                      <CheckCircle2 size={14} />
                      <span>{r.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <AiMentorPanel
              taskId={task.id}
              taskTitle={task.title}
              taskStatement={task.statement}
              workspace={workspaceJson}
              pseudocode={pseudocode}
              attempt={attempt}
            />
          </div>
        )}

        {/* Center Column: Scratch Blockly Editor */}
        <div className="studio-card" style={{ padding: '10px', height: '610px', display: 'flex', flexDirection: 'column' }}>
          <ScratchEditor
            key={task?.id || 'sandbox'}
            allowedBlocks={sandboxMode ? [] : task?.allowedBlocks}
            storageKey={sandboxMode ? 'qadam_sandbox_draft' : `qadam_task_${task?.id}`}
            onChange={(json, pseudo) => {
              setWorkspaceJson(json);
              setPseudocode(pseudo);
            }}
          />
        </div>

        {/* Right Column: Live Stage + Pseudocode + Evaluation Feedback */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="studio-card" style={{ padding: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--ink-muted)' }}>JONLI SAHNA (STAGE)</span>
              <span className="pill pill-sandy" style={{ fontSize: '11px' }}>
                {running ? '● Bajarilmoqda' : 'Tayyor'}
              </span>
            </div>
            <StageCanvas sprite={sprite} running={running} />
          </div>

          {/* Real-time Pseudocode */}
          <div className="studio-card" style={{ padding: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 800, color: 'var(--sandy)', marginBottom: '8px' }}>
              <Code2 size={15} /> MATNLI KO‘RINISH (PSEVDOKOD)
            </div>
            <pre
              style={{
                margin: 0,
                padding: '10px',
                borderRadius: '8px',
                background: 'var(--ebony-deep)',
                border: '1px solid var(--ebony-border)',
                fontSize: '12px',
                lineHeight: 1.5,
                color: 'var(--ink)',
                maxHeight: '150px',
                overflowY: 'auto',
                whiteSpace: 'pre-wrap',
              }}
            >
              {pseudocode}
            </pre>
          </div>

          {/* Automatic Evaluation Feedback */}
          {result && (
            <div
              className="studio-card"
              style={{
                padding: '14px',
                borderColor: result.score >= 70 ? 'var(--ok)' : 'var(--sandy)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <div style={{ fontWeight: 800, fontSize: '15px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Sparkles size={17} color="var(--sandy)" /> Avtomatik baholash natijasi
                </div>
                <span
                  className={`pill ${result.score >= 70 ? 'pill-ok' : 'pill-err'}`}
                  style={{ fontSize: '15px', padding: '5px 12px' }}
                >
                  {result.score} / 100
                </span>
              </div>

              {result.xpEarned > 0 && (
                <div style={{ fontSize: '13px', color: 'var(--sandy)', fontWeight: 700, marginBottom: '8px' }}>
                  🎉 +{result.xpEarned} XP qo‘shildi! (Hisoblash tafakkuri indeksi: {result.feedback.ctScore}%)
                </div>
              )}

              {result.feedback.praise.map((p, i) => (
                <div key={i} style={{ fontSize: '12.5px', color: 'var(--ok)', marginBottom: '4px', display: 'flex', gap: '6px' }}>
                  <CheckCircle2 size={14} style={{ flexShrink: 0, marginTop: 2 }} /> <span>{p}</span>
                </div>
              ))}
              {result.feedback.hints.map((h, i) => (
                <div key={i} style={{ fontSize: '12.5px', color: 'var(--sandy)', marginTop: '6px', display: 'flex', gap: '6px' }}>
                  <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 2 }} /> <span>{h}</span>
                </div>
              ))}
            </div>
          )}

          {sandboxMode && (
            <AiMentorPanel
              taskTitle={projectTitle}
              taskStatement="Erkin ijodiy Scratch loyihasi"
              workspace={workspaceJson}
              pseudocode={pseudocode}
              attempt={1}
            />
          )}
        </div>
      </div>
    </div>
  );
};
