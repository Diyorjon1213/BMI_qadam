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
  Sparkles,
  Sun,
  Trophy,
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

type Tab = 'courses' | 'studio' | 'games' | 'sandbox' | 'leaderboard' | 'teacher';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [tab, setTab] = useState<Tab>('courses');
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [activeTask, setActiveTask] = useState<{ task: TaskItem; lesson: LessonItem } | null>(null);
  const [videoLesson, setVideoLesson] = useState<LessonItem | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (localStorage.getItem('qadam_theme') as 'dark' | 'light') || 'dark');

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
    setTab('courses');
  };

  const updateXp = (xp: number, level: number, badges?: string[]) => {
    setUser((prev) =>
      prev ? { ...prev, xp, level, badges: badges ?? prev.badges } : prev
    );
    loadCourses();
    loadLeaderboard();
  };

  if (!authChecked) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--sandy)', fontWeight: 700 }}>
        QADAM Studio yuklanmoqda...
      </div>
    );
  }

  if (!user) {
    return <LoginView onLogin={(u) => setUser(u)} />;
  }

  const navItems: { id: Tab; label: string; icon: any; roles?: string[] }[] = [
    { id: 'courses', label: 'Kurslar va Video', icon: BookOpen },
    { id: 'games', label: 'O‘yinlar', icon: Gamepad2 },
    { id: 'sandbox', label: 'Erkin Ijod', icon: Code },
    { id: 'leaderboard', label: 'Reyting', icon: Trophy },
    { id: 'teacher', label: 'O‘qituvchi Paneli', icon: GraduationCap, roles: ['TEACHER', 'ADMIN'] },
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Studio Navbar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: 'var(--ebony)',
          borderBottom: '1px solid var(--ebony-border)',
          padding: '10px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{ cursor: 'pointer' }}
          onClick={() => {
            setActiveTask(null);
            setTab('courses');
          }}
        >
          <QadamLogo size={36} />
        </div>

        <nav style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {navItems
            .filter((item) => !item.roles || item.roles.includes(user.role))
            .map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id || (tab === 'studio' && item.id === 'courses');
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id !== 'courses') setActiveTask(null);
                    setTab(item.id);
                  }}
                  style={{
                    background: isActive ? 'var(--sandy)' : 'transparent',
                    color: isActive ? 'var(--ink-on-sandy)' : 'var(--ink-muted)',
                    border: isActive ? '1.5px solid var(--sandy)' : '1.5px solid transparent',
                    borderRadius: '9px',
                    padding: '8px 13px',
                    fontWeight: isActive ? 800 : 600,
                    fontSize: '13.5px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    transition: 'all 0.14s ease',
                  }}
                >
                  <Icon size={16} />
                  {item.label}
                </button>
              );
            })}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            className="btn-ghost"
            style={{ padding: '7px 10px' }}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            title={theme === 'dark' ? 'Kunduzgi rejim (Earthy Forest)' : 'Tungi rejim (Dark Mode)'}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <div
            className="pill pill-muted tabular"
            style={{ padding: '5px 11px', fontSize: '12.5px' }}
          >
            <Zap size={13} color="var(--sandy)" /> {user.xp} XP · Lvl {user.level}
          </div>
          <div style={{ textAlign: 'right', lineHeight: 1.2 }}>
            <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{user.fullName}</div>
            <div style={{ fontSize: '11px', color: 'var(--ink-subtle)' }}>{user.role}</div>
          </div>
          <button className="btn-ghost" style={{ padding: '7px 9px' }} onClick={handleLogout} title="Chiqish">
            <LogOut size={15} />
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main style={{ flex: 1, width: '100%', maxWidth: '1460px', margin: '0 auto', padding: '22px 24px 40px' }}>
        {/* COURSES & VIDEO LESSONS */}
        {tab === 'courses' && !activeTask && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Welcome Banner */}
            <div
              className="studio-card"
              style={{
                padding: '24px 28px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '16px',
                background: 'var(--ebony)',
                borderTop: '2px solid var(--sandy)',
              }}
            >
              <div>
                <span className="pill pill-sandy">
                  <Sparkles size={13} /> XUSH KELIBSIZ, {user.fullName.toUpperCase()}!
                </span>
                <h1 style={{ margin: '10px 0 6px', fontSize: '30px' }}>
                  Algoritmlash va Scratch kursi
                </h1>
                <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: '14.5px', maxWidth: '640px' }}>
                  Har bir darsda qisqa video darslikni tomosha qiling, Scratch studiyasida topshiriqni bajaring va AI ustoz yordamida XP yig‘ing.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button className="btn-sandy" onClick={() => setTab('games')}>
                  <Gamepad2 size={16} /> O‘yinlarni o‘ynash
                </button>
                <button className="btn-outline-sandy" onClick={() => setTab('sandbox')}>
                  <Code size={16} /> Erkin loyiha ochish
                </button>
              </div>
            </div>

            {/* User Badges */}
            {user.badges.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--ink-subtle)' }}>YUTUQ NISHONLARINGIZ:</span>
                {user.badges.map((b, i) => (
                  <span key={i} className="pill pill-sandy">
                    <Award size={13} /> {b}
                  </span>
                ))}
              </div>
            )}

            {/* Uzbek YouTube Video Library */}
            <VideoLibrarySection />

            {/* Modules List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {modules.map((mod) => (
                <div key={mod.id} className="studio-card" style={{ padding: '20px' }}>
                  <div style={{ marginBottom: '14px' }}>
                    <h2 style={{ margin: 0, fontSize: '21px', color: 'var(--sandy)' }}>{mod.title}</h2>
                    <p style={{ margin: '4px 0 0', fontSize: '14px', color: 'var(--ink-muted)' }}>{mod.description}</p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: '14px' }}>
                    {mod.lessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        style={{
                          padding: '16px',
                          borderRadius: '12px',
                          background: 'var(--ebony-deep)',
                          border: '1.5px solid var(--ebony-border)',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '12px',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontWeight: 800, fontSize: '15.5px' }}>{lesson.title}</span>
                            {lesson.videoCompleted && (
                              <span className="pill pill-ok" style={{ fontSize: '11px' }}>
                                <CheckCircle2 size={12} /> Video ko‘rilgan
                              </span>
                            )}
                          </div>
                          <p style={{ margin: '8px 0 0', fontSize: '13px', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                            {lesson.theory}
                          </p>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <button
                            className="btn-outline-sandy"
                            style={{ justifyContent: 'center' }}
                            onClick={() => setVideoLesson(lesson)}
                          >
                            <PlayCircle size={15} /> Video darslik ({lesson.durationMinutes} daq)
                          </button>

                          {lesson.tasks.map((task) => (
                            <div
                              key={task.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '10px',
                                padding: '10px 12px',
                                borderRadius: '9px',
                                background: 'var(--ebony)',
                                border: '1px solid var(--ebony-border)',
                              }}
                            >
                              <div>
                                <div style={{ fontSize: '13.5px', fontWeight: 700 }}>{task.title}</div>
                                <div style={{ fontSize: '11.5px', color: 'var(--ink-subtle)', marginTop: '2px' }}>
                                  +{task.xpReward} XP {task.bestScore !== null ? `· Natija: ${task.bestScore}%` : ''}
                                </div>
                              </div>
                              <button
                                className="btn-sandy"
                                style={{ padding: '7px 13px', fontSize: '12.5px' }}
                                onClick={() => {
                                  setActiveTask({ task, lesson });
                                  setTab('studio');
                                }}
                              >
                                Boshlash
                              </button>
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

        {/* ACTIVE TASK STUDIO */}
        {tab === 'studio' && activeTask && (
          <StudioView
            task={activeTask.task}
            lesson={activeTask.lesson}
            onBack={() => {
              setActiveTask(null);
              setTab('courses');
            }}
            onOpenVideo={(l) => setVideoLesson(l)}
            onXpUpdate={(xp, level) => updateXp(xp, level)}
          />
        )}

        {/* INTERACTIVE GAMES */}
        {tab === 'games' && (
          <GamesHub onXpUpdate={(xp, level, badges) => updateXp(xp, level, badges)} />
        )}

        {/* SANDBOX FREE CREATION */}
        {tab === 'sandbox' && (
          <StudioView sandboxMode onXpUpdate={(xp, level) => updateXp(xp, level)} />
        )}

        {/* LEADERBOARD */}
        {tab === 'leaderboard' && <LeaderboardView students={leaderboard} currentUserId={user.id} userRole={user.role} />}

        {/* TEACHER DASHBOARD */}
        {tab === 'teacher' && (user.role === 'TEACHER' || user.role === 'ADMIN') && <TeacherPanel />}
      </main>

      {/* Video Lesson Modal */}
      {videoLesson && (
        <VideoLessonModal
          lesson={videoLesson}
          onClose={() => setVideoLesson(null)}
          onCompleted={(xp) => {
            updateXp(xp, user.level);
          }}
        />
      )}
    </div>
  );
}
