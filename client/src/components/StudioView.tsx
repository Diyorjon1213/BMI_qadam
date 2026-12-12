import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  ClipboardList,
  Code2,
  Play,
  PlayCircle,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Square,
  X,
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

type DrawerMode = null | 'task' | 'ai';
type ModalMode = null | 'pseudocode' | 'result';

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

  // Focused UX: secondary tools live in drawers or modals
  const [drawer, setDrawer] = useState<DrawerMode>(null);
  const [modal, setModal] = useState<ModalMode>(null);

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
      setModal('result');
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
      setSaveNotice('Loyiha saqlandi');
      setTimeout(() => setSaveNotice(''), 2500);
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', height: '100%' }}>
      {/* Clean Single-Row Studio Toolbar */}
      <div
        className="studio-card"
        style={{
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          {onBack && (
            <button className="btn-ghost" onClick={onBack} style={{ padding: '7px 10px' }}>
              <ArrowLeft size={15} /> Ortga
            </button>
          )}
          {sandboxMode ? (
            <input
              className="studio-input"
              style={{ padding: '6px 10px', width: '240px', fontWeight: 600 }}
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
            />
          ) : (
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '11px', color: 'var(--ink-subtle)', fontWeight: 600 }}>
                {lesson?.title || 'Amaliy topshiriq'}
              </div>
              <h2
                style={{
                  margin: 0,
                  fontSize: '16px',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {task?.title}
              </h2>
            </div>
          )}
        </div>

        {/* Utility Triggers (Open Drawers / Modals) + Primary Run/Submit */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
          {!sandboxMode && task && (
            <button
              className={drawer === 'task' ? 'btn-sandy' : 'btn-ghost'}
              onClick={() => setDrawer(drawer === 'task' ? null : 'task')}
            >
              <ClipboardList size={15} /> Shart
            </button>
          )}
          <button
            className={drawer === 'ai' ? 'btn-sandy' : 'btn-ghost'}
            onClick={() => setDrawer(drawer === 'ai' ? null : 'ai')}
          >
            <Bot size={15} /> AI Ustoz
          </button>
          <button className="btn-ghost" onClick={() => setModal('pseudocode')}>
            <Code2 size={15} /> Psevdokod
          </button>
          {lesson && onOpenVideo && (
            <button className="btn-ghost" onClick={() => onOpenVideo(lesson)}>
              <PlayCircle size={15} /> Video
            </button>
          )}

          <div style={{ width: '1px', height: '22px', background: 'var(--ebony-border)', margin: '0 2px' }} />

          <button className="btn-sandy" onClick={handleRun} disabled={running}>
            <Play size={14} /> {running ? 'Ishlamoqda...' : 'Ishga tushirish'}
          </button>
          {running && (
            <button className="btn-ghost" onClick={handleStop}>
              <Square size={14} />
            </button>
          )}
          <button className="btn-ghost" onClick={handleReset} title="Sahnani qayta boshlash">
            <RotateCcw size={14} />
          </button>

          {sandboxMode ? (
            <button className="btn-outline-sandy" onClick={handleSaveSandbox}>
              <Save size={14} /> {saveNotice || 'Saqlash'}
            </button>
          ) : (
            <button
              className="btn-ghost"
              style={{ borderColor: 'var(--ok)', color: 'var(--ok)', fontWeight: 700 }}
              onClick={handleSubmit}
              disabled={submitting}
            >
              <Send size={14} /> {submitting ? 'Tekshirilmoqda...' : 'Tekshirish'}
            </button>
          )}
        </div>
      </div>

      {/* Focused 2-Pane Workspace: Blockly Editor + Live Stage Only */}
      <div
        className="studio-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.55fr) 410px',
          gap: '14px',
          alignItems: 'stretch',
          minHeight: 'calc(100vh - 155px)',
        }}
      >
        <div className="studio-card" style={{ padding: '10px', display: 'flex', flexDirection: 'column', minHeight: '560px' }}>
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

        <div className="studio-card" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ink-muted)', letterSpacing: '0.04em' }}>
              JONLI SAHNA
            </span>
            <span className={`pill ${running ? 'pill-ok' : 'pill-muted'}`}>
              {running ? 'Bajarilmoqda' : 'Tayyor'}
            </span>
          </div>

          <StageCanvas sprite={sprite} running={running} />

          {/* Compact one-line task reminder when in task mode */}
          {!sandboxMode && task && (
            <div
              style={{
                padding: '12px',
                borderRadius: '10px',
                background: 'var(--ebony-deep)',
                border: '1px solid var(--ebony-border)',
                fontSize: '13px',
                color: 'var(--ink-muted)',
                lineHeight: 1.5,
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink-subtle)', marginBottom: '4px' }}>
                MAQSAD
              </div>
              {task.statement}
            </div>
          )}

          {result && (
            <button
              className="btn-ghost"
              style={{ justifyContent: 'space-between', width: '100%' }}
              onClick={() => setModal('result')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={14} color="var(--sandy)" /> Oxirgi baholash natijasi
              </span>
              <span className={`pill tabular ${result.score >= 70 ? 'pill-ok' : 'pill-err'}`}>{result.score} / 100</span>
            </button>
          )}
        </div>
      </div>

      {/* RIGHT SLIDE-OVER DRAWER (Task Details or AI Mentor) */}
      {drawer && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.45)',
            zIndex: 90,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
          onClick={() => setDrawer(null)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '400px',
              height: '100%',
              background: 'var(--ebony)',
              borderLeft: '1px solid var(--ebony-border)',
              padding: '20px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px' }}>
                {drawer === 'task' ? 'Topshiriq sharti va mezonlar' : 'AI Ustoz maslahati'}
              </h3>
              <button className="btn-ghost" style={{ padding: '6px' }} onClick={() => setDrawer(null)}>
                <X size={16} />
              </button>
            </div>

            {drawer === 'task' && task && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="pill pill-muted">{task.difficulty}</span>
                  <span className="tabular" style={{ fontSize: '13px', fontWeight: 700, color: 'var(--sandy)' }}>
                    +{task.xpReward} XP
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, color: 'var(--ink)' }}>{task.statement}</p>

                <div>
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--ink-subtle)', marginBottom: '8px' }}>
                    QADAM-BAQADAM YO‘RIQNOMA
                  </div>
                  <ol style={{ margin: 0, paddingLeft: '18px', fontSize: '13.5px', color: 'var(--ink-muted)', lineHeight: 1.6 }}>
                    {task.steps.map((s, idx) => (
                      <li key={idx} style={{ marginBottom: '6px' }}>
                        {s}
                      </li>
                    ))}
                  </ol>
                </div>

                <div>
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--ink-subtle)', marginBottom: '8px' }}>
                    BAHOLASH MEZONLARI
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    {task.rules.map((r) => {
                      const isPassed = result?.feedback.passedRules.includes(r.label);
                      return (
                        <div
                          key={r.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '13px',
                            padding: '8px 10px',
                            borderRadius: '8px',
                            background: isPassed ? 'var(--ok-bg)' : 'var(--ebony-deep)',
                            border: `1px solid ${isPassed ? 'rgba(52,211,153,0.35)' : 'var(--ebony-border)'}`,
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
              </div>
            )}

            {drawer === 'ai' && (
              <AiMentorPanel
                taskId={task?.id}
                taskTitle={task?.title || projectTitle}
                taskStatement={task?.statement || 'Erkin ijodiy Scratch loyihasi'}
                workspace={workspaceJson}
                pseudocode={pseudocode}
                attempt={attempt}
              />
            )}
          </div>
        </div>
      )}

      {/* MODAL: Pseudocode or Evaluation Result */}
      {modal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.55)',
            backdropFilter: 'blur(4px)',
            zIndex: 100,
            display: 'grid',
            placeItems: 'center',
            padding: '20px',
          }}
          onClick={() => setModal(null)}
        >
          <div
            className="studio-card"
            style={{ width: '100%', maxWidth: '560px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>
                {modal === 'pseudocode' ? 'Matnli ko‘rinish (Psevdokod)' : 'Avtomatik baholash natijasi'}
              </h3>
              <button className="btn-ghost" style={{ padding: '6px' }} onClick={() => setModal(null)}>
                <X size={16} />
              </button>
            </div>

            {modal === 'pseudocode' && (
              <>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-muted)' }}>
                  Bloklardan avtomatik yaratilgan matnli algoritm — keyingi bosqichda Python/JS ga o‘tish uchun ko‘prik.
                </p>
                <pre
                  style={{
                    margin: 0,
                    padding: '14px',
                    borderRadius: '10px',
                    background: 'var(--ebony-deep)',
                    border: '1px solid var(--ebony-border)',
                    fontSize: '13px',
                    lineHeight: 1.6,
                    color: 'var(--ink)',
                    maxHeight: '340px',
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {pseudocode}
                </pre>
              </>
            )}

            {modal === 'result' && result && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '14px',
                    borderRadius: '10px',
                    background: 'var(--ebony-deep)',
                    border: '1px solid var(--ebony-border)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '12px', color: 'var(--ink-subtle)' }}>Yakuniy ball ({result.attempt}-urinish)</div>
                    <div className="tabular" style={{ fontSize: '28px', fontWeight: 800, color: result.score >= 70 ? 'var(--ok)' : 'var(--sandy)' }}>
                      {result.score} / 100
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    {result.xpEarned > 0 && (
                      <div className="pill pill-sandy tabular">+{result.xpEarned} XP</div>
                    )}
                    <div style={{ fontSize: '12px', color: 'var(--ink-muted)', marginTop: '6px' }}>
                      CT indeksi: {result.feedback.ctScore}%
                    </div>
                  </div>
                </div>

                {result.feedback.praise.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {result.feedback.praise.map((p, i) => (
                      <div key={i} style={{ fontSize: '13px', color: 'var(--ok)', display: 'flex', gap: '7px' }}>
                        <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} /> <span>{p}</span>
                      </div>
                    ))}
                  </div>
                )}

                {result.feedback.hints.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {result.feedback.hints.map((h, i) => (
                      <div key={i} style={{ fontSize: '13px', color: 'var(--sandy)', display: 'flex', gap: '7px' }}>
                        <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} /> <span>{h}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                  {result.score < 100 && (
                    <button
                      className="btn-ghost"
                      onClick={() => {
                        setModal(null);
                        setDrawer('ai');
                      }}
                    >
                      <Bot size={14} /> AI Ustozdan so‘rash
                    </button>
                  )}
                  <button className="btn-sandy" onClick={() => setModal(null)}>
                    Davom etish
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
