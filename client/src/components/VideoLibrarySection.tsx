import React, { useEffect, useState } from 'react';
import { ExternalLink, Play, PlayCircle, Plus, Sparkles, Trash2, X, Youtube } from 'lucide-react';
import { apiFetch } from '../api';

interface VideoItem {
  id: string;
  lessonNo: string;
  title: string;
  topic: string;
  videoUrl: string;
  source: string;
  author: string;
  authorUrl: string;
  isOriginal: boolean;
}

interface VideoLibrarySectionProps {
  canManage?: boolean;
}

function toSafeYouTubeEmbed(url: string): { embedUrl: string; watchUrl: string } {
  const m = url.match(/(?:embed\/|v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (m) {
    return {
      embedUrl: `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0&modestbranding=1`,
      watchUrl: `https://www.youtube.com/watch?v=${m[1]}`,
    };
  }
  return { embedUrl: url, watchUrl: url };
}

export const VideoLibrarySection: React.FC<VideoLibrarySectionProps> = ({ canManage = false }) => {
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [addModal, setAddModal] = useState(false);

  const [lessonNo, setLessonNo] = useState('');
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('Scratch');
  const [videoUrl, setVideoUrl] = useState('');
  const [author, setAuthor] = useState('');
  const [authorUrl, setAuthorUrl] = useState('');
  const [isOriginal, setIsOriginal] = useState(true);

  const load = async () => {
    try {
      const list = await apiFetch<VideoItem[]>('/api/videos');
      setVideos(list);
      if (list.length > 0 && !activeId) setActiveId(list[0].id);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
  }, []);

  const active = videos.find((v) => v.id === activeId) || videos[0] || null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await apiFetch<VideoItem>('/api/videos', {
      method: 'POST',
      body: JSON.stringify({
        lessonNo: lessonNo || `${videos.length + 1}-dars`,
        title,
        topic,
        videoUrl,
        source: isOriginal ? 'QADAM Studio' : 'YouTube',
        author: author || undefined,
        authorUrl,
        isOriginal,
      }),
    });
    setAddModal(false);
    setLessonNo('');
    setTitle('');
    setVideoUrl('');
    await load();
    setActiveId(created.id);
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/videos/${id}`, { method: 'DELETE' });
    setActiveId(null);
    load();
  };

  return (
    <div className="studio-card" style={{ padding: '22px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '18px',
        }}
      >
        <div>
          <span className="pill pill-muted">
            <Youtube size={14} /> VIDEO DARSLIKLAR KUTUBXONASI
          </span>
          <h1 style={{ margin: '8px 0 4px', fontSize: '23px' }}>
            Scratch bo‘yicha video darslar ({videos.length} ta)
          </h1>
          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--ink-muted)' }}>
            Original darslar va ochiq ta’limiy YouTube manbalari (mualliflik huquqi ko‘rsatilgan holda).
          </p>
        </div>

        {canManage && (
          <button className="btn-sandy" onClick={() => setAddModal(true)}>
            <Plus size={15} /> Video dars qo‘shish
          </button>
        )}
      </div>

      {active ? (
        <div className="studio-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.45fr) minmax(300px, 0.85fr)', gap: '16px', alignItems: 'start' }}>
          <div>
            <div
              style={{
                position: 'relative',
                paddingTop: '56.25%',
                borderRadius: '14px',
                overflow: 'hidden',
                border: '1px solid var(--ebony-border)',
                background: '#11161f',
              }}
            >
              <iframe
                key={active.id}
                src={toSafeYouTubeEmbed(active.videoUrl).embedUrl}
                title={active.title}
                referrerPolicy="strict-origin-when-cross-origin"
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>

            {/* Video Title & Mandatory Attribution Bar + Direct YouTube Fallback */}
            <div
              style={{
                marginTop: '12px',
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'var(--ebony-deep)',
                border: '1px solid var(--ebony-border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span className="pill pill-muted">{active.lessonNo}</span>
                  {active.isOriginal && (
                    <span className="pill pill-sandy">
                      <Sparkles size={11} /> Original dars
                    </span>
                  )}
                  <span style={{ fontWeight: 700, fontSize: '15px' }}>{active.title}</span>
                </div>
                <div style={{ fontSize: '12.5px', color: 'var(--ink-muted)', marginTop: '6px' }}>
                  Manba: <strong>{active.source}</strong> · Muallif: <strong>{active.author}</strong>
                  {' · '}
                  <a
                    href={toSafeYouTubeEmbed(active.videoUrl).watchUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: 'var(--sandy)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}
                  >
                    YouTube’da ochish <ExternalLink size={12} />
                  </a>
                </div>
              </div>

              {canManage && (
                <button
                  className="btn-ghost"
                  style={{ color: 'var(--err)', padding: '6px 9px' }}
                  onClick={() => handleDelete(active.id)}
                  title="Videoni o‘chirish"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', maxHeight: '460px', overflowY: 'auto', paddingRight: '4px' }}>
            {videos.map((v) => {
              const isCurrent = v.id === active.id;
              return (
                <button
                  key={v.id}
                  onClick={() => setActiveId(v.id)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: isCurrent ? 'var(--sandy)' : 'var(--ebony-deep)',
                    color: isCurrent ? 'var(--ink-on-sandy)' : 'var(--ink)',
                    border: `1px solid ${isCurrent ? 'var(--sandy)' : 'var(--ebony-border)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <div
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: '8px',
                      background: isCurrent ? 'rgba(0, 0, 0, 0.22)' : 'var(--ebony)',
                      color: isCurrent ? 'var(--ink-on-sandy)' : 'var(--sandy)',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {isCurrent ? <Play size={14} fill="currentColor" /> : <PlayCircle size={15} />}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        color: isCurrent ? 'var(--ink-on-sandy)' : 'var(--ink-muted)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <span>{v.lessonNo} · {v.topic}</span>
                      {v.isOriginal && <span>★ Original</span>}
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: isCurrent ? 700 : 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {v.title}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div style={{ padding: '30px', textAlign: 'center', color: 'var(--ink-muted)' }}>Video darslar yuklanmoqda...</div>
      )}

      {/* Add Video Modal */}
      {addModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 100, display: 'grid', placeItems: 'center', padding: '20px' }}
          onClick={() => setAddModal(false)}
        >
          <form
            onSubmit={handleAdd}
            className="studio-card"
            style={{ width: '100%', maxWidth: '480px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '12px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px' }}>Yangi video dars qo‘shish</h3>
              <button type="button" className="btn-ghost" style={{ padding: '6px' }} onClick={() => setAddModal(false)}>
                <X size={16} />
              </button>
            </div>
            <input className="studio-input" placeholder="Dars raqami (masalan: 9-dars)" value={lessonNo} onChange={(e) => setLessonNo(e.target.value)} />
            <input className="studio-input" placeholder="Video sarlavhasi" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <input className="studio-input" placeholder="Mavzu (masalan: Sikllar)" value={topic} onChange={(e) => setTopic(e.target.value)} />
            <input className="studio-input" placeholder="YouTube havola (https://youtu.be/... yoki embed)" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} required />
            <input className="studio-input" placeholder="Muallif / Kanal nomi" value={author} onChange={(e) => setAuthor(e.target.value)} />
            <input className="studio-input" placeholder="Manba havolasi (ixtiyoriy)" value={authorUrl} onChange={(e) => setAuthorUrl(e.target.value)} />
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--ink)' }}>
              <input type="checkbox" checked={isOriginal} onChange={(e) => setIsOriginal(e.target.checked)} />
              «Original dars» sifatida belgilash (o‘z videoyim)
            </label>
            <button type="submit" className="btn-sandy" style={{ justifyContent: 'center' }}>
              Saqlash
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
