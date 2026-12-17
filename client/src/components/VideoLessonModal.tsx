import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Clock, PlayCircle, X } from 'lucide-react';
import { LessonItem } from '../types';
import { apiFetch } from '../api';

interface VideoLessonModalProps {
  lesson: LessonItem;
  onClose: () => void;
  onCompleted: (xp: number) => void;
}

export const VideoLessonModal: React.FC<VideoLessonModalProps> = ({ lesson, onClose, onCompleted }) => {
  const [completed, setCompleted] = useState(lesson.videoCompleted);
  const [saving, setSaving] = useState(false);

  const markComplete = async () => {
    setSaving(true);
    try {
      const res = await apiFetch(`/api/lessons/${lesson.id}/video-complete`, { method: 'POST' });
      setCompleted(true);
      onCompleted(res.xp);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 19, 27, 0.82)',
        backdropFilter: 'blur(6px)',
        display: 'grid',
        placeItems: 'center',
        zIndex: 100,
        padding: '20px',
      }}
      onClick={onClose}
    >
      <div
        className="studio-card"
        style={{
          width: '100%',
          maxWidth: '880px',
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: '22px',
          borderColor: 'var(--sandy)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '14px' }}>
          <div>
            <span className="pill pill-sandy">
              <PlayCircle size={13} /> VIDEO DARSLIK · {lesson.durationMinutes} daqiqa
            </span>
            <h2 style={{ margin: '8px 0 0', fontSize: '24px' }}>{lesson.title}</h2>
          </div>
          <button className="btn-ghost" onClick={onClose} style={{ padding: '8px' }}>
            <X size={18} />
          </button>
        </div>

        {/* Video Frame */}
        <div
          style={{
            position: 'relative',
            paddingTop: '56.25%',
            borderRadius: '12px',
            overflow: 'hidden',
            border: '1.5px solid var(--ebony-border)',
            background: '#11161f',
          }}
        >
          {lesson.videoUrl ? (
            <iframe
              src={lesson.videoUrl.replace('www.youtube.com/embed/', 'www.youtube-nocookie.com/embed/') + '?rel=0&modestbranding=1'}
              title={lesson.title}
              referrerPolicy="strict-origin-when-cross-origin"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: 'var(--ink-muted)' }}>
              Video manzili kiritilmagan
            </div>
          )}
        </div>

        {/* Chapters & Theory */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '14px', marginTop: '16px' }}>
          <div style={{ background: 'var(--ebony-deep)', padding: '14px', borderRadius: '10px', border: '1px solid var(--ebony-border)' }}>
            <div style={{ fontWeight: 800, fontSize: '13px', color: 'var(--sandy)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Clock size={14} /> VIDEO BO‘LIMLARI
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {lesson.videoChapters.map((ch, i) => (
                <div key={i} style={{ display: 'flex', gap: '10px', fontSize: '13px', alignItems: 'center' }}>
                  <span className="font-mono" style={{ color: 'var(--sandy)', fontWeight: 600 }}>
                    {ch.time}
                  </span>
                  <span style={{ color: 'var(--ink-muted)' }}>{ch.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: 'var(--ebony-deep)', padding: '14px', borderRadius: '10px', border: '1px solid var(--ebony-border)' }}>
            <div style={{ fontWeight: 800, fontSize: '13px', color: 'var(--sandy)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <BookOpen size={14} /> QISQA NAZARIYA
            </div>
            <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.6, color: 'var(--ink-muted)' }}>{lesson.theory}</p>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
          {completed ? (
            <span className="pill pill-ok" style={{ padding: '8px 14px', fontSize: '13.5px' }}>
              <CheckCircle2 size={16} /> Video darslik yakunlangan
            </span>
          ) : (
            <button className="btn-sandy" onClick={markComplete} disabled={saving}>
              <CheckCircle2 size={16} /> {saving ? 'Saqlanmoqda...' : 'Darsni ko‘rdim (+20 XP)'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
