import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Code,
  Gamepad2,
  GraduationCap,
  LogOut,
  Moon,
  PlayCircle,
  Sun,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { apiFetch, getToken, setToken } from './api';
import { LessonItem, ModuleItem, TaskItem, User } from './types';
import { LoginView } from './components/LoginView';
import { StudioView } from './components/StudioView';
import { GamesHub } from './components/GamesHub';
import { VideoLessonModal } from './components/VideoLessonModal';
import { TeacherPanel } from './components/TeacherPanel';
import { LeaderboardView } from './components/LeaderboardView';
import { VideoLibrarySection } from './components/VideoLibrarySection';
import { QadamLogo } from './components/QadamLogo';

type Screen = 'courses' | 'videos' | 'studio' | 'games' | 'sandbox' | 'leaderboard' | 'teacher';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [screen, setScreen] = useState<Screen>('courses');
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [activeTask, setActiveTask] = useState<{ task: TaskItem; lesson: LessonItem } | null>(null);
  const [videoLesson, setVideoLesson] = useState<LessonItem | null>(null);
  const [profileModal, setProfileModal] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(
    () => (localStorage.getItem('qadam_theme') as 'dark' | 'light') || 'dark'
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('qadam_theme', theme);
  }, [theme]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    apiFetch<User>('/api/auth/me')
      .then((u) => setUser(u))
      .catch(() => setToken(null))
      .finally(() => setAuthChecked(true));
  }, []);

  const loadCourses = async () => {
    try {
      const mods = await apiFetch<ModuleItem[]>('/api/modules');
      setModules(mods);
    } catch {
      // ignore
    }
  };

  const loadLeaderboard = async () => {
    try {
      const lb = await apiFetch<any[]>('/api/leaderboard');
      setLeaderboard(lb);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (user) {
      loadCourses();
      loadLeaderboard();
    }
  }, [user]);

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setActiveTask(null);
    setScreen('courses');
  };

  const updateXp = (xp: number, level: number, badges?: string[]) => {
    setUser((prev) => (prev ? { ...prev, xp, level, badges: badges ?? prev.badges } : prev));
    loadCourses();
    loadLeaderboard();
  };

  if (!authChecked) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--ink-muted)', fontWeight: 600 }}>
        QADAM Studio yuklanmoqda...
      </div>
    );
  }

  if (!user) {
    return <LoginView onLogin={(u) => setUser(u)} />;
  }

  const navItems: { id: Screen; label: string; icon: any; roles?: string[] }[] = [
    { id: 'courses', label: 'Kurslar', icon: BookOpen },
    { id: 'videos', label: 'Video darslar', icon: PlayCircle },
    { id: 'games', label: 'O‘yinlar', icon: Gamepad2 },
    { id: 'sandbox', label: 'Erkin Ijod', icon: Code },
    { id: 'leaderboard', label: 'Reyting', icon: Trophy },
    { id: 'teacher', label: 'O‘qituvchi', icon: GraduationCap, roles: ['TEACHER', 'ADMIN'] },
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: 'var(--ebony-deep)' }}>
      {/* Left Dedicated Sidebar (Navigation + Secondary Utilities) */}
      <aside
        style={{
          width: '232px',
          flexShrink: 0,
          background: 'var(--ebony)',
          borderRight: '1px solid var(--ebony-border)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '18px 12px',
          position: 'sticky',
          top: 0,
          height: '100vh',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          <div
            style={{ padding: '2px 8px', cursor: 'pointer' }}
            onClick={() => {
              setActiveTask(null);
              setScreen('courses');
            }}
          >
            <QadamLogo size={34} />
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {navItems
              .filter((item) => !item.roles || item.roles.includes(user.role))
              .map((item) => {
                const Icon = item.icon;
                const isActive = screen === item.id || (screen === 'studio' && item.id === 'courses');
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.id !== 'courses') setActiveTask(null);
                      setScreen(item.id);
                    }}
                    style={{
                      width: '100%',
                      background: isActive ? 'var(--sandy)' : 'transparent',
                      color: isActive ? 'var(--ink-on-sandy)' : 'var(--ink-muted)',
                      border: 'none',
                      borderRadius: '9px',
                      padding: '10px 12px',
                      fontWeight: isActive ? 700 : 500,
                      fontSize: '13.5px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      textAlign: 'left',
                      transition: 'all 0.14s ease',
                    }}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
          </nav>
        </div>

        {/* Bottom Utility Dock (Profile, Theme, Logout) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--ebony-border)', paddingTop: '12px' }}>
          <button
            onClick={() => setProfileModal(true)}
            style={{
              width: '100%',
              background: 'var(--ebony-deep)',
              border: '1px solid var(--ebony-border)',
              borderRadius: '10px',
              padding: '10px',
              textAlign: 'left',
              color: 'var(--ink)',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <div style={{ fontWeight: 600, fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user.fullName}
            </div>
            <div className="tabular" style={{ fontSize: '11.5px', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Zap size={12} color="var(--sandy)" /> {user.xp} XP · Daraja {user.level}
            </div>
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            <button
              className="btn-ghost"
              style={{ justifyContent: 'center', padding: '7px' }}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span style={{ fontSize: '12px' }}>{theme === 'dark' ? 'Yorug‘' : 'Tungi'}</span>
            </button>
            <button
              className="btn-ghost"
              style={{ justifyContent: 'center', padding: '7px' }}
              onClick={handleLogout}
              title="Chiqish"
            >
              <LogOut size={14} />
              <span style={{ fontSize: '12px' }}>Chiqish</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Single-Purpose Screen Viewport */}
      <main style={{ flex: 1, minWidth: 0, padding: '24px 28px 40px', overflowY: 'auto' }}>
        {/* SCREEN 1: COURSES (Only modules & tasks) */}
        {screen === 'courses' && !activeTask && (
          <div style={{ maxWidth: '1060px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700 }}>O‘quv kurslari</h1>
                <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: 'var(--ink-muted)' }}>
                  Algoritmlash modullarini bosqichma-bosqich o‘rganing va amaliy topshiriqlarni bajaring.
                </p>
              </div>
              <span className="pill pill-muted tabular">{modules.length} ta modul</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {modules.map((mod) => (
                <div key={mod.id} className="studio-card" style={{ padding: '20px' }}>
                  <div style={{ marginBottom: '14px' }}>
                    <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>{mod.title}</h2>
                    <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: 'var(--ink-muted)' }}>{mod.description}</p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '12px' }}>
                    {mod.lessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        style={{
                          padding: '15px',
                          borderRadius: '10px',
                          background: 'var(--ebony-deep)',
                          border: '1px solid var(--ebony-border)',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '12px',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontWeight: 600, fontSize: '14.5px' }}>{lesson.title}</span>
                            {lesson.videoCompleted && (
                              <span className="pill pill-ok" style={{ fontSize: '11px' }}>
                                <CheckCircle2 size={11} /> Ko‘rilgan
                              </span>
                            )}
                          </div>
                          <p style={{ margin: '6px 0 0', fontSize: '13px', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                            {lesson.theory}
                          </p>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {lesson.tasks.map((task) => (
                            <div
                              key={task.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '10px',
                                padding: '10px 12px',
                                borderRadius: '8px',
                                background: 'var(--ebony)',
                                border: '1px solid var(--ebony-border)',
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: '13px', fontWeight: 600 }}>{task.title}</div>
                                <div className="tabular" style={{ fontSize: '11.5px', color: 'var(--ink-subtle)', marginTop: '2px' }}>
                                  +{task.xpReward} XP {task.bestScore !== null ? `· Natija: ${task.bestScore}%` : ''}
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                                <button
                                  className="btn-ghost"
                                  style={{ padding: '6px 9px', fontSize: '12px' }}
                                  onClick={() => setVideoLesson(lesson)}
                                  title="Dars videosi"
                                >
                                  <PlayCircle size={14} />
                                </button>
                                <button
                                  className="btn-sandy"
                                  style={{ padding: '6px 12px', fontSize: '12.5px' }}
                                  onClick={() => {
                                    setActiveTask({ task, lesson });
                                    setScreen('studio');
                                  }}
                                >
                                  Boshlash
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SCREEN 2: DEDICATED VIDEO LESSONS */}
        {screen === 'videos' && (
          <div style={{ maxWidth: '1120px', margin: '0 auto' }}>
            <VideoLibrarySection />
          </div>
        )}

        {/* SCREEN 3: FOCUSED TASK STUDIO */}
        {screen === 'studio' && activeTask && (
          <StudioView
            task={activeTask.task}
            lesson={activeTask.lesson}
            onBack={() => {
              setActiveTask(null);
              setScreen('courses');
            }}
            onOpenVideo={(l) => setVideoLesson(l)}
            onXpUpdate={(xp, level) => updateXp(xp, level)}
          />
        )}

        {/* SCREEN 4: INTERACTIVE GAMES */}
        {screen === 'games' && <GamesHub onXpUpdate={(xp, level, badges) => updateXp(xp, level, badges)} />}

        {/* SCREEN 5: SANDBOX FREE CREATION */}
        {screen === 'sandbox' && <StudioView sandboxMode onXpUpdate={(xp, level) => updateXp(xp, level)} />}

        {/* SCREEN 6: LEADERBOARD */}
        {screen === 'leaderboard' && (
          <LeaderboardView students={leaderboard} currentUserId={user.id} userRole={user.role} />
        )}

        {/* SCREEN 7: TEACHER PANEL */}
        {screen === 'teacher' && (user.role === 'TEACHER' || user.role === 'ADMIN') && <TeacherPanel />}
      </main>

      {/* Video Lesson Modal */}
      {videoLesson && (
        <VideoLessonModal
          lesson={videoLesson}
          onClose={() => setVideoLesson(null)}
          onCompleted={(xp) => updateXp(xp, user.level)}
        />
      )}

      {/* Profile & Badges Modal (Moved out of main screen) */}
      {profileModal && (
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
          onClick={() => setProfileModal(false)}
        >
          <div
            className="studio-card"
            style={{ width: '100%', maxWidth: '440px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>Profil va yutuqlar</h3>
              <button className="btn-ghost" style={{ padding: '6px' }} onClick={() => setProfileModal(false)}>
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                padding: '14px',
                borderRadius: '10px',
                background: 'var(--ebony-deep)',
                border: '1px solid var(--ebony-border)',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '16px' }}>{user.fullName}</div>
              <div style={{ fontSize: '12.5px', color: 'var(--ink-muted)', marginTop: '2px' }}>
                @{user.login} · {user.role}
              </div>
              <div className="tabular" style={{ marginTop: '10px', fontSize: '14px', fontWeight: 700, color: 'var(--sandy)' }}>
                {user.xp} XP · Daraja {user.level}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ink-subtle)', marginBottom: '8px' }}>
                YUTUQ NISHONLARI
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                {user.badges.length > 0 ? (
                  user.badges.map((b, i) => (
                    <span key={i} className="pill pill-muted">
                      <Award size={12} color="var(--sandy)" /> {b}
                    </span>
                  ))
                ) : (
                  <span style={{ fontSize: '13px', color: 'var(--ink-muted)' }}>Hali nishonlar olinmagan.</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
