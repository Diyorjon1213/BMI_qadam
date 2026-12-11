import React, { useState } from 'react';
import { ExternalLink, Play, PlayCircle, Youtube } from 'lucide-react';

interface UzbekVideo {
  id: string;
  lessonNo: string;
  title: string;
  topic: string;
}

const UZBEK_PLAYLIST_VIDEOS: UzbekVideo[] = [
  { id: '4P15F2UrvE0', lessonNo: '1-dars', title: 'Scratch dasturi bilan tanishish (Kirish)', topic: 'Boshlang‘ich' },
  { id: 'aqKZmLDKSOk', lessonNo: '2-dars', title: 'Scratch dasturi interfeysi bilan tanishish', topic: 'Interfeys' },
  { id: 'zAcwouPol9c', lessonNo: '3-dars', title: 'Scratch dasturida ajoyib o‘yin yasaymiz', topic: 'Amaliy o‘yin' },
  { id: '1bVM-lDPJCE', lessonNo: '4-dars', title: 'Ko‘rinishlar bo‘limi va yangi o‘yin', topic: 'Ko‘rinish' },
  { id: 'Sw3TFJf5KnY', lessonNo: '5-dars (1-qism)', title: 'Ko‘rinishlar bo‘limining davomi va dastur kodi', topic: 'Ko‘rinish' },
  { id: 'K-RmK4SMPvw', lessonNo: '5-dars (2-qism)', title: 'Ko‘rinishlar bo‘limi va dastur kodi davomi', topic: 'Amaliyot' },
  { id: 'hUUt5GQDcEo', lessonNo: '6-dars', title: 'Ovoz bo‘limidan foydalanish va amalda qo‘llash', topic: 'Tovush' },
  { id: '_4G9smNVcDw', lessonNo: '7-dars', title: 'Hodisalar bo‘limi bilan tanishish', topic: 'Hodisalar' },
  { id: 'Ic3wZcnm0bo', lessonNo: '8-dars (1-qism)', title: 'Koinot jangi o‘yini va yangi tugmacha', topic: 'Loyiha' },
  { id: 'zoZ5SdAle_E', lessonNo: '8-dars (2-qism)', title: 'Koinot jangi o‘yinini yakunlash', topic: 'Loyiha' },
];

export const VideoLibrarySection: React.FC = () => {
  const [active, setActive] = useState<UzbekVideo>(UZBEK_PLAYLIST_VIDEOS[0]);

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
          <span className="pill pill-sandy">
            <Youtube size={14} /> O‘ZBEKCHA VIDEO DARSLAR TO‘PLAMI
          </span>
          <h2 style={{ margin: '8px 0 4px', fontSize: '24px' }}>
            Scratch bo‘yicha to‘liq video kurs ({UZBEK_PLAYLIST_VIDEOS.length} ta dars)
          </h2>
          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--ink-muted)' }}>
            Istalgan darsni tanlang va platformadan chiqmasdan o‘zbek tilida tomosha qiling.
          </p>
        </div>
        <a
          href="https://youtube.com/playlist?list=PLDBFjb87zfuH5PHgrri7VQIJ0CWZ0aIa8"
          target="_blank"
          rel="noreferrer"
          className="btn-outline-sandy"
          style={{ textDecoration: 'none' }}
        >
          YouTube’da ochish <ExternalLink size={14} />
        </a>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.45fr) minmax(300px, 0.85fr)', gap: '16px', alignItems: 'start' }}>
        {/* Active Video Player */}
        <div>
          <div
            style={{
              position: 'relative',
              paddingTop: '56.25%',
              borderRadius: '14px',
              overflow: 'hidden',
              border: '2px solid var(--sandy-border)',
              background: '#11161f',
              boxShadow: 'var(--shadow-hard)',
            }}
          >
            <iframe
              key={active.id}
              src={`https://www.youtube.com/embed/${active.id}?rel=0`}
              title={active.title}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div>
              <span className="pill pill-sandy" style={{ fontSize: '11px', marginRight: '8px' }}>
                {active.lessonNo}
              </span>
              <span style={{ fontWeight: 800, fontSize: '16px' }}>{active.title}</span>
            </div>
            <span style={{ fontSize: '12px', color: 'var(--ink-subtle)' }}>Bo‘lim: {active.topic}</span>
          </div>
        </div>

        {/* Playlist Sidebar */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '7px',
            maxHeight: '430px',
            overflowY: 'auto',
            paddingRight: '4px',
          }}
        >
          {UZBEK_PLAYLIST_VIDEOS.map((v) => {
            const isCurrent = v.id === active.id;
            return (
              <button
                key={v.id}
                onClick={() => setActive(v)}
                style={{
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: isCurrent ? 'var(--sandy)' : 'var(--ebony-deep)',
                  color: isCurrent ? 'var(--ink-on-sandy)' : 'var(--ink)',
                  border: `1.5px solid ${isCurrent ? 'var(--sandy)' : 'var(--ebony-border)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  transition: 'all 0.14s ease',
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
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      opacity: isCurrent ? 0.85 : 0.85,
                      color: isCurrent ? 'var(--ink-on-sandy)' : 'var(--sandy)',
                    }}
                  >
                    {v.lessonNo} · {v.topic}
                  </div>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: isCurrent ? 800 : 600,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {v.title}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
