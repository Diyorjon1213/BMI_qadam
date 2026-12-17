import React, { useRef, useState } from 'react';
import { ArrowLeft, Award, Bug, Compass, GitBranch, HelpCircle, Orbit, Palette, Play, RotateCcw, Sparkles, SunMedium, X, Zap } from 'lucide-react';
import { ScratchEditor } from './ScratchEditor';
import { StageCanvas } from './StageCanvas';
import { createInitialSpriteState, runWorkspaceScript, SpriteState } from '../scratch/runtime';
import { GameDef, GAMES_CATALOG, GameSubLevel } from '../scratch/gameRules';
import { apiFetch } from '../api';

interface GamesHubProps {
  onXpUpdate: (xp: number, level: number, badges: string[]) => void;
}

export const GamesHub: React.FC<GamesHubProps> = ({ onXpUpdate }) => {
  const [selectedGame, setSelectedGame] = useState<GameDef | null>(null);
  const [levelIdx, setLevelIdx] = useState(0);
  const [workspaceJson, setWorkspaceJson] = useState<any>({});
  const [sprite, setSprite] = useState<SpriteState>(() => createInitialSpriteState());
  const [running, setRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [hintModal, setHintModal] = useState(false);
  const runSignal = useRef({ cancelled: false });

  const activeLevel: GameSubLevel | null = selectedGame ? selectedGame.levels[levelIdx] : null;

  const openGame = (game: GameDef, idx = 0) => {
    runSignal.current.cancelled = true;
    setRunning(false);
    setSelectedGame(game);
    setLevelIdx(idx);
    const lvl = game.levels[idx];
    setWorkspaceJson(lvl.starterWorkspace || {});
    setSprite(createInitialSpriteState(lvl.startX, lvl.startY));
    setStatusMsg(null);
  };

  const handleRun = async () => {
    if (!selectedGame || !activeLevel) return;
    runSignal.current.cancelled = true;
    const signal = { cancelled: false };
    runSignal.current = signal;
    setRunning(true);
    setStatusMsg(null);

    const init = createInitialSpriteState(activeLevel.startX, activeLevel.startY);
    setSprite(init);

    const { finalState } = await runWorkspaceScript(workspaceJson, init, setSprite, signal);
    setRunning(false);
    if (signal.cancelled) return;

    const check = activeLevel.checkWin(finalState, workspaceJson);
    if (check.won) {
      setStatusMsg({ type: 'ok', text: `${check.message} (+${activeLevel.xp} XP)` });
      try {
        const res = await apiFetch('/api/games/complete', {
          method: 'POST',
          body: JSON.stringify({
            gameId: selectedGame.id,
            levelName: `${selectedGame.title} — ${activeLevel.name}`,
            xpReward: activeLevel.xp,
          }),
        });
        onXpUpdate(res.xp, res.level, res.badges);
      } catch {
        // ignore network error
      }
    } else {
      setStatusMsg({ type: 'err', text: check.message });
    }
  };

  const handleReset = () => {
    if (!activeLevel) return;
    runSignal.current.cancelled = true;
    setRunning(false);
    setSprite(createInitialSpriteState(activeLevel.startX, activeLevel.startY));
    setStatusMsg(null);
  };

  const icons = {
    maze: Compass,
    debug: Bug,
    draw: Palette,
    cond: GitBranch,
    counter: Zap,
    space: Orbit,
    colors: SunMedium,
    spiral: Sparkles,
  };

  if (!selectedGame || !activeLevel) {
    return (
      <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700 }}>Interaktiv algoritmik o‘yinlar ({GAMES_CATALOG.length} ta o‘yin)</h1>
          <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: 'var(--ink-muted)' }}>
            Har bir o‘yinda 2 tadan daraja bor (jami {GAMES_CATALOG.length * 2} bosqich). Tanlang va o‘ynang!
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '14px' }}>
          {GAMES_CATALOG.map((g) => {
            const Icon = icons[g.id];
            const totalXp = g.levels.reduce((s, l) => s + l.xp, 0);
            return (
              <div
                key={g.id}
                className="studio-card card-interactive"
                style={{
                  padding: '20px',
                  borderTop: `3px solid ${g.accent}`,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '16px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: '11px',
                        background: `${g.accent}1f`,
                        border: `1px solid ${g.accent}55`,
                        color: g.accent,
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <Icon size={21} />
                    </div>
                    <span className="pill pill-muted tabular">{g.levels.length} daraja · +{totalXp} XP</span>
                  </div>
                  <h2 style={{ margin: '0 0 6px', fontSize: '16.5px' }}>{g.title}</h2>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-muted)', lineHeight: 1.5 }}>{g.summary}</p>
                </div>

                <button className="btn-sandy" style={{ width: '100%', justifyContent: 'center' }} onClick={() => openGame(g, 0)}>
                  <Play size={14} /> O‘ynash
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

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
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            className="btn-ghost"
            onClick={() => {
              runSignal.current.cancelled = true;
              setSelectedGame(null);
            }}
          >
            <ArrowLeft size={14} /> O‘yinlar
          </button>
          <h2 style={{ margin: 0, fontSize: '16px' }}>{selectedGame.title}</h2>
          <div className="seg-tabs">
            {selectedGame.levels.map((lvl, idx) => (
              <button
                key={lvl.levelNo}
                className={`seg-tab ${idx === levelIdx ? 'active' : ''}`}
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={() => openGame(selectedGame, idx)}
              >
                {lvl.levelNo}-daraja
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn-ghost" onClick={() => setHintModal(true)} aria-label="O‘yin yo‘riqnomasi">
            <HelpCircle size={14} /> Yo‘riqnoma
          </button>
          <button className="btn-sandy" onClick={handleRun} disabled={running}>
            <Play size={14} /> {running ? 'Bajarilmoqda...' : 'Sinash'}
          </button>
          <button className="btn-ghost" onClick={handleReset} aria-label="Qayta boshlash">
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div className="studio-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.5fr) 410px', gap: '14px', minHeight: 'calc(100vh - 155px)' }}>
        <div className="studio-card" style={{ padding: '10px', minHeight: '500px', display: 'flex', flexDirection: 'column' }}>
          <ScratchEditor
            key={`${selectedGame.id}_${activeLevel.levelNo}`}
            allowedBlocks={activeLevel.allowedBlocks}
            initialWorkspace={activeLevel.starterWorkspace}
            storageKey={`qadam_game_${selectedGame.id}_l${activeLevel.levelNo}`}
            onChange={(json) => setWorkspaceJson(json)}
          />
        </div>

        <div className="studio-card" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ink-muted)' }}>{activeLevel.name}</span>
            <span className="pill pill-muted tabular">+{activeLevel.xp} XP</span>
          </div>
          <StageCanvas sprite={sprite} overlay={activeLevel.overlay} running={running} />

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
            {activeLevel.description}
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

      {hintModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.55)', zIndex: 100, display: 'grid', placeItems: 'center', padding: '20px' }}
          onClick={() => setHintModal(false)}
        >
          <div className="studio-card" style={{ maxWidth: '440px', width: '100%', padding: '20px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '17px' }}>O‘yin yo‘riqnomasi</h3>
              <button className="btn-ghost" style={{ padding: '6px' }} onClick={() => setHintModal(false)} aria-label="Yopish">
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--ink-muted)', lineHeight: 1.6 }}>{activeLevel.hint}</p>
          </div>
        </div>
      )}
    </div>
  );
};
