import React, { useRef, useState } from 'react';
import { Award, Bug, Compass, Palette, Play, RotateCcw, Trophy } from 'lucide-react';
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
    description:
      'Qahramon (-120, -60) nuqtada turibdi. Qizil to‘siqqa tegmasdan (110, 70) nuqtadagi yashil yulduzga (★) yetib boring!',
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
      if (dist <= 34) {
        return { won: true, message: 'Barakalla! Xazinaga muvaffaqiyatli yetib bordingiz!' };
      }
      return {
        won: false,
        message: `Hali marraga yetmadingiz (yulduzgacha masofa: ${Math.round(dist)} piksel). Qadamlar sonini moslab ko‘ring!`,
      };
    },
  },
  {
    id: 'debug',
    title: 'Xatoni top (Debug o‘yini)',
    badge: 'Xato Ovchisi',
    xp: 90,
    description:
      'Quyidagi dastur kvadrat chizishi kerak edi, lekin unda 2 ta xato bor (qalam tushirilmagan va burchak noto‘g‘ri). Bloklarni tuzating va ishga tushiring!',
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
                      next: {
                        block: {
                          type: 'scratch_turn_right',
                          fields: { DEG: 45 },
                        },
                      },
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
      if (s.segments.length === 0) {
        return { won: false, message: 'Chizma ko‘rinmayapti — «Qalamni tushir» blokini qo‘shing!' };
      }
      return { won: false, message: 'Shakl yopilmadi — kvadrat uchun burilish burchagi 90° bo‘lishi kerak!' };
    },
  },
  {
    id: 'draw',
    title: 'Naqsh ustasi (Yulduz chizish)',
    badge: 'Naqsh Ustasi',
    xp: 100,
    description:
      'Sikl yordamida 5 qirrali yulduz yoki kamida 5 ta chiziqdan iborat geometrik naqsh chizing! (Yulduz siri: 5 marta takrorla → 110 qadam yur → 144° o‘ngga buril).',
    hint: '«Qalamni tushir» + «5 marta takrorla» ichida 110 qadam yurish va 144 daraja burilish.',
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
        return { won: true, message: `Zo‘r ijod! ${s.segments.length} ta chiziqdan iborat ajoyib naqsh yaratdingiz!` };
      }
      return { won: false, message: 'Kamida 5 ta chiziq chizish uchun sikl va «Qalamni tushir» blokidan foydalaning.' };
    },
  },
];

interface GamesHubProps {
  onXpUpdate: (xp: number, level: number, badges: string[]) => void;
}

export const GamesHub: React.FC<GamesHubProps> = ({ onXpUpdate }) => {
  const [selected, setSelected] = useState<GameLevel>(GAMES[0]);
  const [workspaceJson, setWorkspaceJson] = useState<any>(GAMES[0].starterWorkspace || {});
  const [sprite, setSprite] = useState<SpriteState>(() => createInitialSpriteState(GAMES[0].startX, GAMES[0].startY));
  const [running, setRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'info' | 'err'; text: string } | null>(null);
  const runSignal = useRef({ cancelled: false });

  const switchGame = (game: GameLevel) => {
    runSignal.current.cancelled = true;
    setRunning(false);
    setSelected(game);
    setSprite(createInitialSpriteState(game.startX, game.startY));
    setStatusMsg(null);
  };

  const handleRun = async () => {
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
    runSignal.current.cancelled = true;
    setRunning(false);
    setSprite(createInitialSpriteState(selected.startX, selected.startY));
    setStatusMsg(null);
  };

  const icons = { maze: Compass, debug: Bug, draw: Palette };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Game Selector Bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
        {GAMES.map((g) => {
          const Icon = icons[g.id];
          const active = g.id === selected.id;
          return (
            <button
              key={g.id}
              onClick={() => switchGame(g)}
              className="studio-card"
              style={{
                textAlign: 'left',
                padding: '14px 16px',
                borderColor: active ? 'var(--sandy)' : 'var(--ebony-border)',
                boxShadow: active ? 'var(--shadow-sandy)' : 'var(--shadow-hard)',
                background: active ? 'var(--ebony-elevated)' : 'var(--ebony)',
                color: 'var(--ink)',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: '10px',
                  background: active ? 'var(--sandy)' : 'var(--ebony-deep)',
                  color: active ? 'var(--ink-on-sandy)' : 'var(--sandy)',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <Icon size={22} />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '15px' }}>{g.title}</div>
                <div style={{ fontSize: '12px', color: 'var(--sandy)', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Trophy size={13} /> +{g.xp} XP · {g.badge}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Game Arena */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(320px, 0.9fr)', gap: '16px' }}>
        <div className="studio-card" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '19px', color: 'var(--sandy)' }}>{selected.title}</h3>
              <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: 'var(--ink-muted)' }}>{selected.description}</p>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn-sandy" onClick={handleRun} disabled={running}>
                <Play size={15} /> {running ? 'Bajarilmoqda...' : 'O‘ynash / Sinash'}
              </button>
              <button className="btn-ghost" onClick={handleReset}>
                <RotateCcw size={15} /> Qayta
              </button>
            </div>
          </div>

          <div style={{ height: '470px' }}>
            <ScratchEditor
              key={selected.id}
              allowedBlocks={selected.allowedBlocks}
              initialWorkspace={selected.starterWorkspace}
              storageKey={`qadam_game_${selected.id}`}
              onChange={(json) => setWorkspaceJson(json)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="studio-card" style={{ padding: '14px' }}>
            <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--ink-muted)', marginBottom: '8px' }}>
              O‘YIN SAHNASI
            </div>
            <StageCanvas sprite={sprite} overlay={selected.overlay} running={running} />
          </div>

          {statusMsg && (
            <div
              className="studio-card"
              style={{
                padding: '14px',
                borderColor: statusMsg.type === 'ok' ? 'var(--ok)' : 'var(--err)',
                background: statusMsg.type === 'ok' ? 'var(--ok-bg)' : 'var(--err-bg)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontWeight: 600,
                fontSize: '14px',
              }}
            >
              <Award size={20} color={statusMsg.type === 'ok' ? 'var(--ok)' : 'var(--err)'} />
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="studio-card" style={{ padding: '14px' }}>
            <div style={{ fontWeight: 800, fontSize: '13px', color: 'var(--sandy)', marginBottom: '6px' }}>
              💡 QISQA YO‘RIQNOMA
            </div>
            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--ink-muted)', lineHeight: 1.5 }}>{selected.hint}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
