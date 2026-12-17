import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Code,
  Gamepad2,
  GraduationCap,
  Menu,
  MessageSquare,
  Moon,
  PlayCircle,
  ShieldCheck,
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
import { ProfileView } from './components/ProfileView';
import { AiChatView } from './components/AiChatView';
import { GroupChatView } from './components/GroupChatView';
import { AdminPanel } from './components/AdminPanel';
import { AssessmentView } from './components/AssessmentView';

type Screen =
  | 'courses'
  | 'videos'
  | 'studio'
  | 'games'
  | 'sandbox'
  | 'groups'
  | 'ai'
  | 'assessments'
  | 'leaderboard'
  | 'teacher'
  | 'admin'
  | 'profile';

const SCREEN_TITLES: Record<Screen, string> = {
  courses: 'O‘quv kurslari',
  videos: 'Video darslar',
  studio: 'Scratch Studiyasi',
  games: 'Algoritmik o‘yinlar',
  sandbox: 'Erkin Ijod',
  groups: 'Sinf Chati',
  ai: 'AI Ustoz',
  assessments: 'Testlar va So‘rovnoma',
  leaderboard: 'Sinf reytingi',
  teacher: 'O‘qituvchi nazorat paneli',
  admin: 'Administrator konsoli',
  profile: 'Shaxsiy profil',
};

const MODULE_ACCENTS = ['#ffeb3b', '#38bdf8', '#34d399', '#a78bfa', '#fb923c', '#fb7185'];

function defaultScreenForRole(role: User['role']): Screen {
  if (role === 'ADMIN') return 'admin';
  if (role === 'TEACHER') return 'teacher';
  return 'courses';
}

function initials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((x) => x[0] || '')
    .join('')
    .toUpperCase();
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [serverWaking, setServerWaking] = useState(false);
  const [targetGrade, setTargetGrade] = useState('5–6-sinf');
  const [screen, setScreen] = useState<Screen>('courses');
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [activeTask, setActiveTask] = useState<{ task: TaskItem; lesson: LessonItem } | null>(null);
  const [videoLesson, setVideoLesson] = useState<LessonItem | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(
    () => (localStorage.getItem('qadam_theme') as 'dark' | 'light') || 'dark'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('qadam_theme', theme);
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    const wakeTimer = window.setTimeout(() => {
      if (!cancelled) setServerWaking(true);
    }, 2200);

    const checkServerAndAuth = async (attempt = 0) => {
      try {
        const healthRes = await fetch('/api/health');
        if (!healthRes.ok) throw new Error('Waking');
        const health = await healthRes.json();
        if (!cancelled && health?.targetGrade) setTargetGrade(health.targetGrade);
        window.clearTimeout(wakeTimer);
        if (!cancelled) setServerWaking(false);

        const token = getToken();
        if (!token) {
          if (!cancelled) setAuthChecked(true);
          return;
        }
        try {
          const u = await apiFetch<User>('/api/auth/me');
          if (!cancelled) {
            setUser(u);
            setScreen(defaultScreenForRole(u.role));
          }
        } catch {
          setToken(null);
        } finally {
          if (!cancelled) setAuthChecked(true);
        }
      } catch {
        if (!cancelled) setServerWaking(true);
        if (attempt < 15 && !cancelled) {
          window.setTimeout(() => checkServerAndAuth(attempt + 1), 3500);
        } else if (!cancelled) {
          setServerWaking(false);
          setAuthChecked(true);
        }
      }
    };

    checkServerAndAuth();
    return () => {
      cancelled = true;
      window.clearTimeout(wakeTimer);
    };
  }, []);

  const loadCourses = async () => {
    try {
      const mods = await apiFetch<ModuleItem[]>('/api/modules');
      setModules(mods);
      if (mods.length > 0 && !selectedModuleId) {
        setSelectedModuleId(mods[0].id);
      }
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

  const handleLogin = (u: User) => {
    setUser(u);
    setActiveTask(null);
    setScreen(defaultScreenForRole(u.role));
  };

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
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px' }}>
        <div className="studio-card" style={{ maxWidth: '420px', width: '100%', padding: '28px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
          <QadamLogo size={46} />
          <div style={{ fontWeight: 700, fontSize: '16px', color: 'var(--ink)' }}>
            {serverWaking ? 'Server uyg‘onmoqda, 30–60 soniya kuting...' : 'QADAM Studio yuklanmoqda...'}
          </div>
          {serverWaking && (
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
              Platforma bepul bulut serverida joylashgani sababli qisqa tanaffusdan so‘ng qayta ishga tushmoqda.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView onLogin={handleLogin} />;
  }

  // Profile is intentionally placed ONLY at the bottom of the sidebar
  const roleNavMap: Record<User['role'], { id: Screen; label: string; icon: any }[]> = {
    STUDENT: [
      { id: 'courses', label: 'Kurslar', icon: BookOpen },
      { id: 'videos', label: 'Video darslar', icon: PlayCircle },
      { id: 'games', label: 'O‘yinlar', icon: Gamepad2 },
      { id: 'assessments', label: 'Testlar', icon: ClipboardCheck },
      { id: 'sandbox', label: 'Erkin Ijod', icon: Code },
      { id: 'groups', label: 'Sinf Chati', icon: MessageSquare },
      { id: 'ai', label: 'AI Ustoz', icon: Bot },
      { id: 'leaderboard', label: 'Reyting', icon: Trophy },
    ],
    TEACHER: [
      { id: 'teacher', label: 'Nazorat Paneli', icon: GraduationCap },
      { id: 'groups', label: 'Guruhlar va Chat', icon: MessageSquare },
      { id: 'leaderboard', label: 'Sinf Reytingi', icon: Trophy },
      { id: 'ai', label: 'AI Metodist', icon: Bot },
      { id: 'courses', label: 'Kurslar', icon: BookOpen },
      { id: 'videos', label: 'Video darslar', icon: PlayCircle },
    ],
    ADMIN: [
      { id: 'admin', label: 'Tizim Konsoli', icon: ShieldCheck },
      { id: 'groups', label: 'Guruhlar va Chat', icon: MessageSquare },
      { id: 'teacher', label: 'O‘qituvchi Tahlili', icon: GraduationCap },
      { id: 'ai', label: 'AI Yordamchi', icon: Bot },
      { id: 'leaderboard', label: 'Reyting', icon: Trophy },
    ],
  };

  const roleBadgeText =
    user.role === 'ADMIN' ? 'ADMIN CONSOLE' : user.role === 'TEACHER' ? 'O‘QITUVCHI' : 'O‘QUVCHI';

  const navItems = roleNavMap[user.role];
  const activeModule = modules.find((m) => m.id === selectedModuleId) || modules[0] || null;

  return (
    <div className="app-shell" style={{ minHeight: '100vh', display: 'flex' }}>
      {mobileMenuOpen && (
        <div onClick={() => setMobileMenuOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 75 }} />
      )}

      {/* Left Role-Aware Sidebar (Profile pinned at bottom) */}
      <aside
        className={`app-sidebar ${mobileMenuOpen ? 'open' : ''}`}
        style={{
          width: '236px',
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{ padding: '2px 8px', cursor: 'pointer' }}
            onClick={() => {
              setActiveTask(null);
              setScreen(defaultScreenForRole(user.role));
              setMobileMenuOpen(false);
            }}
          >
            <QadamLogo size={34} />
          </div>

          <div
            style={{
              margin: '0 6px',
              padding: '5px 10px',
              borderRadius: '8px',
              background: 'var(--ebony-deep)',
              border: '1px solid var(--ebony-border)',
              fontSize: '10.5px',
              fontWeight: 700,
              letterSpacing: '0.07em',
              color: user.role === 'STUDENT' ? 'var(--ink-muted)' : 'var(--sandy)',
            }}
          >
            {roleBadgeText} · {targetGrade}
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = screen === item.id || (screen === 'studio' && item.id === 'courses');
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id !== 'courses') setActiveTask(null);
                    setScreen(item.id);
                    setMobileMenuOpen(false);
                  }}
                  style={{
                    width: '100%',
                    background: isActive ? 'var(--sandy)' : 'transparent',
                    color: isActive ? 'var(--ink-on-sandy)' : 'var(--ink-muted)',
                    border: 'none',
                    borderRadius: '10px',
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

        {/* Bottom Sidebar: Dedicated Profile Card (Logout lives inside Profile) */}
        <div style={{ borderTop: '1px solid var(--ebony-border)', paddingTop: '12px' }}>
          <button
            onClick={() => {
              setScreen('profile');
              setMobileMenuOpen(false);
            }}
            style={{
              width: '100%',
              background: screen === 'profile' ? 'var(--sandy-dim)' : 'var(--ebony-deep)',
              border: `1px solid ${screen === 'profile' ? 'var(--sandy)' : 'var(--ebony-border)'}`,
              borderRadius: '12px',
              padding: '10px',
              textAlign: 'left',
              color: 'var(--ink)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              transition: 'border-color 0.15s ease',
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '10px',
                background: 'var(--ebony-elevated)',
                border: '1px solid var(--sandy-border)',
                color: 'var(--sandy)',
                fontWeight: 800,
                fontSize: '13px',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              {initials(user.fullName)}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.fullName}
              </div>
              <div className="tabular" style={{ fontSize: '11.5px', color: 'var(--ink-muted)' }}>
                Profil · Daraja {user.level}
              </div>
            </div>
            <ChevronRight size={15} color="var(--ink-subtle)" />
          </button>
        </div>
      </aside>

      {/* Right Content Column: Top Header Bar (with Dark/Light toggle on right) + Screen */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header
          style={{
            height: '58px',
            position: 'sticky',
            top: 0,
            zIndex: 50,
            background: 'color-mix(in srgb, var(--ebony) 88%, transparent)',
            backdropFilter: 'blur(12px)',
            borderBottom: '1px solid var(--ebony-border)',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              className="btn-ghost mobile-topbar"
              style={{ padding: '6px 9px', position: 'static', border: '1px solid var(--ebony-border)' }}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Menyuni ochish"
            >
              {mobileMenuOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
            <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--ink)' }}>
              {SCREEN_TITLES[screen]}
            </span>
          </div>

          {/* Right side of Top Menu: XP pill + Dark/Light Mode Switch */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="pill pill-muted tabular" style={{ padding: '5px 11px', fontSize: '12.5px' }}>
              <Zap size={13} color="var(--sandy)" /> {user.xp} XP
            </div>
            <button
              className="btn-ghost"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Mavzuni o‘zgartirish"
              style={{ padding: '7px 12px', borderRadius: '999px' }}
            >
              {theme === 'dark' ? <Sun size={15} color="var(--sandy)" /> : <Moon size={15} />}
              <span style={{ fontSize: '12.5px', fontWeight: 600 }}>
                {theme === 'dark' ? 'Kunduzgi' : 'Tungi'}
              </span>
            </button>
          </div>
        </header>

        <main className="app-main" style={{ flex: 1, padding: '24px 28px 40px' }}>
          {/* CLEAN, LOW-TEXT COURSES SCREEN */}
          {screen === 'courses' && !activeTask && (
            <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Module Selector Grid (Compact, visual, low text) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                {modules.map((mod, idx) => {
                  const accent = MODULE_ACCENTS[idx % MODULE_ACCENTS.length];
                  const tasks = mod.lessons.flatMap((l) => l.tasks);
                  const doneCount = tasks.filter((t) => (t.bestScore ?? 0) >= 70).length;
                  const pct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;
                  const isSelected = activeModule?.id === mod.id;

                  return (
                    <button
                      key={mod.id}
                      onClick={() => setSelectedModuleId(mod.id)}
                      className="studio-card card-interactive"
                      style={{
                        textAlign: 'left',
                        padding: '16px',
                        borderTop: `3px solid ${accent}`,
                        borderColor: isSelected ? accent : 'var(--ebony-border)',
                        background: isSelected ? 'var(--ebony-elevated)' : 'var(--ebony)',
                        color: 'var(--ink)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="pill pill-muted tabular" style={{ fontSize: '11px' }}>
                          {mod.order}-modul
                        </span>
                        <span className="tabular" style={{ fontSize: '12px', fontWeight: 700, color: accent }}>
                          {doneCount}/{tasks.length}
                        </span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '14.5px', lineHeight: 1.35 }}>
                        {mod.title.replace(/^\d+-modul\.\s*/i, '')}
                      </div>
                      <div style={{ height: '5px', background: 'var(--ebony-deep)', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{ width: `${Math.max(6, pct)}%`, height: '100%', background: accent, borderRadius: '999px' }} />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Module Tasks (Focused & Minimal Text) */}
              {activeModule && (
                <div className="studio-card" style={{ padding: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                    <h2 style={{ margin: 0, fontSize: '18px' }}>{activeModule.title}</h2>
                    {activeModule.lessons[0] && (
                      <button className="btn-outline-sandy" onClick={() => setVideoLesson(activeModule.lessons[0])}>
                        <PlayCircle size={15} /> Video va qisqa nazariya
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                    {activeModule.lessons.flatMap((lesson) =>
                      lesson.tasks.map((task) => {
                        const passed = (task.bestScore ?? 0) >= 70;
                        return (
                          <div
                            key={task.id}
                            style={{
                              padding: '16px',
                              borderRadius: '12px',
                              background: 'var(--ebony-deep)',
                              border: `1px solid ${passed ? 'rgba(52, 211, 153, 0.4)' : 'var(--ebony-border)'}`,
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: '14px',
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                <span className={`pill ${passed ? 'pill-ok' : 'pill-muted'}`} style={{ fontSize: '11px' }}>
                                  {passed ? (
                                    <>
                                      <CheckCircle2 size={11} /> {task.bestScore}%
                                    </>
                                  ) : (
                                    task.difficulty
                                  )}
                                </span>
                                <span className="tabular" style={{ fontSize: '12px', fontWeight: 700, color: 'var(--sandy)' }}>
                                  +{task.xpReward} XP
                                </span>
                              </div>
                              <div style={{ fontWeight: 700, fontSize: '15px' }}>{task.title}</div>
                            </div>

                            <button
                              className="btn-sandy"
                              style={{ width: '100%', justifyContent: 'center' }}
                              onClick={() => {
                                setActiveTask({ task, lesson });
                                setScreen('studio');
                              }}
                            >
                              {passed ? 'Qayta ishlash' : 'Boshlash'}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {screen === 'videos' && (
            <div style={{ maxWidth: '1120px', margin: '0 auto' }}>
              <VideoLibrarySection canManage={user.role === 'TEACHER' || user.role === 'ADMIN'} />
            </div>
          )}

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

          {screen === 'games' && <GamesHub onXpUpdate={(xp, level, badges) => updateXp(xp, level, badges)} />}

          {screen === 'sandbox' && <StudioView sandboxMode onXpUpdate={(xp, level) => updateXp(xp, level)} />}

          {screen === 'groups' && <GroupChatView userId={user.id} userRole={user.role} />}

          {screen === 'ai' && <AiChatView userRole={user.role} userName={user.fullName} />}

          {screen === 'assessments' && <AssessmentView />}

          {screen === 'leaderboard' && (
            <LeaderboardView students={leaderboard} currentUserId={user.id} userRole={user.role} />
          )}

          {screen === 'teacher' && (user.role === 'TEACHER' || user.role === 'ADMIN') && <TeacherPanel />}

          {screen === 'admin' && user.role === 'ADMIN' && <AdminPanel />}

          {screen === 'profile' && <ProfileView onUserUpdated={(u) => setUser(u)} onLogout={handleLogout} />}
        </main>
      </div>

      {videoLesson && (
        <VideoLessonModal
          lesson={videoLesson}
          onClose={() => setVideoLesson(null)}
          onCompleted={(xp) => updateXp(xp, user.level)}
        />
      )}
    </div>
  );
}
