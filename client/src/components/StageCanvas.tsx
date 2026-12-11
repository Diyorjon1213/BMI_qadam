import React, { useEffect, useRef } from 'react';
import { SpriteState } from '../scratch/runtime';

export interface StageOverlay {
  goal?: { x: number; y: number; radius: number };
  obstacles?: { x: number; y: number; w: number; h: number }[];
  guideShape?: 'square' | 'triangle' | 'star';
}

interface StageCanvasProps {
  sprite: SpriteState;
  overlay?: StageOverlay;
  running: boolean;
}

export const StageCanvas: React.FC<StageCanvasProps> = ({ sprite, overlay, running }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const cx = W / 2;
    const cy = H / 2;

    const toPxX = (x: number) => cx + x;
    const toPxY = (y: number) => cy - y;

    // 1. Background
    ctx.fillStyle = '#181e28';
    ctx.fillRect(0, 0, W, H);

    // 2. Subtle grid
    ctx.strokeStyle = 'rgba(182, 194, 212, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 25) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 25) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = 'rgba(254, 239, 76, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(W, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, H);
    ctx.stroke();

    // 3. Optional Game Overlay (Obstacles & Goal)
    if (overlay?.obstacles) {
      for (const ob of overlay.obstacles) {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.22)';
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2;
        const px = toPxX(ob.x);
        const py = toPxY(ob.y);
        ctx.fillRect(px - ob.w / 2, py - ob.h / 2, ob.w, ob.h);
        ctx.strokeRect(px - ob.w / 2, py - ob.h / 2, ob.w, ob.h);
      }
    }

    if (overlay?.goal) {
      const gx = toPxX(overlay.goal.x);
      const gy = toPxY(overlay.goal.y);
      ctx.beginPath();
      ctx.arc(gx, gy, overlay.goal.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', gx, gy);
    }

    // 4. Pen Drawing Segments
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.5;
    for (const seg of sprite.segments) {
      ctx.strokeStyle = seg.color;
      ctx.beginPath();
      ctx.moveTo(toPxX(seg.x1), toPxY(seg.y1));
      ctx.lineTo(toPxX(seg.x2), toPxY(seg.y2));
      ctx.stroke();
    }

    // 5. QADAM Mascot Sprite (geometric friendly robot-fox)
    const sx = toPxX(sprite.x);
    const sy = toPxY(sprite.y);
    const scale = sprite.size / 100;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate((-sprite.angle * Math.PI) / 180);
    ctx.scale(scale, scale);

    // Direction indicator glow
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(14, -6);
    ctx.lineTo(14, 6);
    ctx.closePath();
    ctx.fillStyle = running ? '#4ade80' : '#feef4c';
    ctx.fill();

    // Body hexagon/rounded square
    ctx.fillStyle = sprite.color;
    ctx.strokeStyle = '#121720';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-15, -15, 30, 30, 8);
    ctx.fill();
    ctx.stroke();

    // Cute eyes
    ctx.fillStyle = '#181e28';
    ctx.beginPath();
    ctx.arc(4, -5, 3, 0, Math.PI * 2);
    ctx.arc(4, 5, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 6. Speech Bubble
    if (sprite.speech) {
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      const text = sprite.speech;
      const padX = 12;
      const tw = Math.min(200, ctx.measureText(text).width + padX * 2);
      const bx = Math.max(8, Math.min(W - tw - 8, sx - tw / 2));
      const by = Math.max(8, sy - 54);

      ctx.fillStyle = '#feef4c';
      ctx.strokeStyle = '#121720';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 30, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#181e28';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text.slice(0, 26), bx + tw / 2, by + 15);
    }
  }, [sprite, overlay, running]);

  return (
    <div style={{ position: 'relative' }}>
      <canvas
        ref={canvasRef}
        width={400}
        height={290}
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
          borderRadius: '12px',
          border: '1.5px solid var(--ebony-border)',
          background: '#181e28',
        }}
      />
      {/* Live coordinates & variables HUD */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          marginTop: '8px',
          fontSize: '12px',
          fontFamily: 'var(--font-mono)',
          color: 'var(--ink-muted)',
        }}
      >
        <span className="pill" style={{ background: 'var(--ebony-deep)', border: '1px solid var(--ebony-border)' }}>
          x: {Math.round(sprite.x)}
        </span>
        <span className="pill" style={{ background: 'var(--ebony-deep)', border: '1px solid var(--ebony-border)' }}>
          y: {Math.round(sprite.y)}
        </span>
        <span className="pill" style={{ background: 'var(--ebony-deep)', border: '1px solid var(--ebony-border)' }}>
          ∠ {Math.round(sprite.angle)}°
        </span>
        {Object.entries(sprite.variables).map(([k, v]) => (
          <span
            key={k}
            className="pill pill-sandy"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {k}: {v}
          </span>
        ))}
      </div>
    </div>
  );
};
