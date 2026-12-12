import React, { useRef, useState } from 'react';
import { ArrowLeft, Award, Bug, Compass, HelpCircle, Palette, Play, RotateCcw, X } from 'lucide-react';
import { ScratchEditor } from './ScratchEditor';
import { StageCanvas, StageOverlay } from './StageCanvas';
import { createInitialSpriteState, runWorkspaceScript, SpriteState } from '../scratch/runtime';
import { apiFetch } from '../api';

interface GameLevel {
  id: 'maze' | 'debug' | 'draw';
  title: string;
  badge: string;
  xp: number;
  description: string;
  hint: string;
  startX: number;
  startY: number;
  allowedBlocks: string[];
  starterWorkspace?: any;
  overlay?: StageOverlay;
  checkWin: (finalState: SpriteState, workspaceJson: any) => { won: boolean; message: string };
}

const GAMES: GameLevel[] = [
  {
    id: 'maze',
    title: 'Xazina ovi (Labirint)',
    badge: 'Xazina Ovchisi',
    xp: 80,
    description: 'Qizil to‘siqqa tegmasdan (110, 70) nuqtadagi yashil yulduzga (★) yetib boring.',
    hint: 'Avval o‘ngga ~230 qadam yuring, so‘ng chapga 90° burilib ~130 qadam yuqoriga yuring.',
    startX: -120,
    startY: -60,
    allowedBlocks: ['scratch_when_flag', 'scratch_move', 'scratch_turn_left', 'scratch_turn_right', 'scratch_repeat'],
    overlay: {
      goal: { x: 110, y: 70, radius: 28 },
      obstacles: [
        { x: -20, y: 55, w: 90, h: 70 },
        { x: 10, y: -110, w: 120, h: 30 },
      ],
    },
    checkWin: (s) => {
      const dist = Math.hypot(s.x - 110, s.y - 70);
      if (dist <= 34) return { won: true, message: 'Barakalla! Xazinaga muvaffaqiyatli yetib bordingiz!' };
      return {
        won: false,
        message: `Hali marraga yetmadingiz (masofa: ${Math.round(dist)} piksel). Qadamlar sonini moslab ko‘ring.`,
      };
    },
  },
  {
    id: 'debug',
    title: 'Xatoni top (Debug)',
    badge: 'Xato Ovchisi',
    xp: 90,
    description: 'Buzilgan skriptdagi 2 ta xatoni tuzating va to‘liq kvadrat chizing.',
    hint: '«Qalamni tushir» blokini qo‘shing va burilish burchagini 90 daraja qiling.',
    startX: -45,
    startY: 45,
    allowedBlocks: [
      'scratch_when_flag',
      'scratch_pen_down',
      'scratch_pen_color',
      'scratch_repeat',
      'scratch_move',
      'scratch_turn_right',
    ],
    starterWorkspace: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'scratch_when_flag',
            x: 30,
            y: 30,
            next: {
              block: {
                type: 'scratch_repeat',
                fields: { TIMES: 4 },
                inputs: {
                  DO: {
                    block: {
                      type: 'scratch_move',
                      fields: { STEPS: 90 },
                      next: { block: { type: 'scratch_turn_right', fields: { DEG: 45 } } },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
    checkWin: (s) => {
      if (s.segments.length >= 4 && Math.hypot(s.x - -45, s.y - 45) < 12) {
        return { won: true, message: 'Ajoyib! Barcha xatolarni topib, ideal kvadrat chizdingiz!' };
      }
      if (s.segments.length === 0) return { won: false, message: 'Chizma ko‘rinmayapti — «Qalamni tushir» blokini qo‘shing.' };
      return { won: false, message: 'Shakl yopilmadi — kvadrat uchun burilish burchagi 90° bo‘lishi kerak.' };
    },
  },
  {
    id: 'draw',
    title: 'Naqsh ustasi (Yulduz)',
    badge: 'Naqsh Ustasi',
    xp: 100,
    description: 'Sikl yordamida 5 qirrali yulduz yoki kamida 5 chiziqli geometrik naqsh chizing.',
    hint: '«Qalamni tushir» + «5 marta takrorla» ichida 110 qadam yurish va 144° burilish.',
    startX: -55,
    startY: 20,
    allowedBlocks: [
      'scratch_when_flag',
      'scratch_pen_down',
      'scratch_pen_color',
      'scratch_pen_clear',
      'scratch_repeat',
      'scratch_move',
      'scratch_turn_right',
      'scratch_turn_left',
    ],
    checkWin: (s) => {
      if (s.segments.length >= 5) {
        return { won: true, message: `Zo‘r ijod! ${s.segments.length} ta chiziqdan iborat naqsh yaratdingiz!` };
      }
      return { won: false, message: 'Kamida 5 ta chiziq chizish uchun sikl va «Qalamni tushir» blokidan foydalaning.' };
    },
  },
];

interface GamesHubProps {
  onXpUpdate: (xp: number, level: number, badges: string[]) => void;
}

export const GamesHub: React.FC<GamesHubProps> = ({ onXpUpdate }) => {
  const [selected, setSelected] = useState<GameLevel | null>(null);
  const [workspaceJson, setWorkspaceJson] = useState<any>({});
  const [sprite, setSprite] = useState<SpriteState>(() => createInitialSpriteState());
  const [running, setRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [hintModal, setHintModal] = useState(false);
  const runSignal = useRef({ cancelled: false });

  const openGame = (game: GameLevel) => {
    runSignal.current.cancelled = true;
    setRunning(false);
    setSelected(game);
    setWorkspaceJson(game.starterWorkspace || {});
    setSprite(createInitialSpriteState(game.startX, game.startY));
    setStatusMsg(null);
  };

  const handleRun = async () => {
    if (!selected) return;
    runSignal.current.cancelled = true;
    const signal = { cancelled: false };
    runSignal.current = signal;
    setRunning(true);
    setStatusMsg(null);

    const init = createInitialSpriteState(selected.startX, selected.startY);
    setSprite(init);

    const { finalState } = await runWorkspaceScript(workspaceJson, init, setSprite, signal);
    setRunning(false);
    if (signal.cancelled) return;

    const check = selected.checkWin(finalState, workspaceJson);
    if (check.won) {
      setStatusMsg({ type: 'ok', text: `${check.message} (+${selected.xp} XP)` });
      try {
        const res = await apiFetch('/api/games/complete', {
          method: 'POST',
          body: JSON.stringify({ gameId: selected.id, levelName: selected.title, xpReward: selected.xp }),
        });
        onXpUpdate(res.xp, res.level, res.badges);
      } catch {
        // ignore
      }
    } else {
      setStatusMsg({ type: 'err', text: check.message });
    }
  };

  const handleReset = () => {
    if (!selected) return;
    runSignal.current.cancelled = true;
    setRunning(false);
    setSprite(createInitialSpriteState(selected.startX, selected.startY));
    setStatusMsg(null);
  };

  const icons = { maze: Compass, debug: Bug, draw: Palette };

  // SCREEN A: Dedicated Game Selection Screen
  if (!selected) {
    return (
      <div style={{ maxWidth: '980px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700 }}>Interaktiv algoritmik o‘yinlar</h1>
          <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: 'var(--ink-muted)' }}>
            O‘yinni tanlang va Scratch bloklari yordamida mantiqiy vazifani bajaring.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
          {GAMES.map((g) => {
            const Icon = icons[g.id];
            return (
              <div
                key={g.id}
                className="studio-card"
                style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px' }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: '10px',
                        background: 'var(--ebony-deep)',
                        border: '1px solid var(--ebony-border)',
                        color: 'var(--sandy)',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <Icon size={20} />
                    </div>
                    <span className="pill pill-muted tabular">+{g.xp} XP</span>
                  </div>
                  <h2 style={{ margin: '0 0 6px', fontSize: '17px' }}>{g.title}</h2>
                  <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--ink-muted)', lineHeight: 1.5 }}>{g.description}</p>
                </div>

                <button className="btn-sandy" style={{ width: '100%', justifyContent: 'center' }} onClick={() => openGame(g)}>
                  <Play size={14} /> O‘yinni ochish
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // SCREEN B: Focused Game Arena (Editor + Stage Only, Hint in Modal)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div
        className="studio-card"
        style={{
          padding: '10px 14px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            className="btn-ghost"
            onClick={() => {
              runSignal.current.cancelled = true;
              setSelected(null);
            }}
          >
            <ArrowLeft size={14} /> O‘yinlar
          </button>
          <h2 style={{ margin: 0, fontSize: '16px' }}>{selected.title}</h2>
          <span className="pill pill-muted tabular">+{selected.xp} XP</span>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn-ghost" onClick={() => setHintModal(true)}>
            <HelpCircle size={14} /> Yo‘riqnoma
          </button>
          <button className="btn-sandy" onClick={handleRun} disabled={running}>
            <Play size={14} /> {running ? 'Bajarilmoqda...' : 'Sinash'}
          </button>
          <button className="btn-ghost" onClick={handleReset}>
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.5fr) 410px', gap: '14px', minHeight: 'calc(100vh - 155px)' }}>
        <div className="studio-card" style={{ padding: '10px', minHeight: '540px', display: 'flex', flexDirection: 'column' }}>
          <ScratchEditor
            key={selected.id}
            allowedBlocks={selected.allowedBlocks}
            initialWorkspace={selected.starterWorkspace}
            storageKey={`qadam_game_${selected.id}`}
            onChange={(json) => setWorkspaceJson(json)}
          />
        </div>

        <div className="studio-card" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ink-muted)' }}>O‘YIN SAHNASI</span>
          <StageCanvas sprite={sprite} overlay={selected.overlay} running={running} />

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
            {selected.description}
          </div>

          {statusMsg && (
            <div
              style={{
                padding: '12px',
                borderRadius: '10px',
                border: `1px solid ${statusMsg.type === 'ok' ? 'var(--ok)' : 'var(--err)'}`,
                background: statusMsg.type === 'ok' ? 'var(--ok-bg)' : 'var(--err-bg)',
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
                fontWeight: 600,
                fontSize: '13.5px',
              }}
            >
              <Award size={18} color={statusMsg.type === 'ok' ? 'var(--ok)' : 'var(--err)'} />
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* Hint Modal */}
      {hintModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.55)',
            zIndex: 100,
            display: 'grid',
            placeItems: 'center',
            padding: '20px',
          }}
          onClick={() => setHintModal(false)}
        >
          <div className="studio-card" style={{ maxWidth: '440px', width: '100%', padding: '20px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '17px' }}>O‘yin yo‘riqnomasi</h3>
              <button className="btn-ghost" style={{ padding: '6px' }} onClick={() => setHintModal(false)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--ink-muted)', lineHeight: 1.6 }}>{selected.hint}</p>
          </div>
        </div>
      )}
    </div>
  );
};
