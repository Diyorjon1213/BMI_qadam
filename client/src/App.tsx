import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Code,
  Gamepad2,
  GraduationCap,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PlayCircle,
  ShieldCheck,
  Sun,
  Trophy,
  User as UserIcon,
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

function defaultScreenForRole(role: User['role']): Screen {
  if (role === 'ADMIN') return 'admin';
  if (role === 'TEACHER') return 'teacher';
  return 'courses';
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [serverWaking, setServerWaking] = useState(false);
  const [targetGrade, setTargetGrade] = useState('5–6-sinf');
  const [screen, setScreen] = useState<Screen>('courses');
  const [modules, setModules] = useState<ModuleItem[]>([]);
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
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--ebony-deep)',
          padding: '24px',
        }}
      >
        <div
          className="studio-card"
          style={{ maxWidth: '420px', width: '100%', padding: '28px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}
        >
          <QadamLogo size={46} />
          <div style={{ fontWeight: 700, fontSize: '16px', color: 'var(--ink)' }}>
            {serverWaking ? 'Server uyg‘onmoqda, 30–60 soniya kuting...' : 'QADAM Studio yuklanmoqda...'}
          </div>
          {serverWaking && (
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
              Platforma bepul bulut serverida joylashgani sababli qisqa tanaffusdan so‘ng qayta ishga tushmoqda. Sahifani yopmang — ulanish avtomatik tiklanadi.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView onLogin={handleLogin} />;
  }

  // Distinct Role-Specific Navigation Sets
  const roleNavMap: Record<User['role'], { id: Screen; label: string; icon: any }[]> = {
    STUDENT: [
      { id: 'courses', label: 'Kurslar', icon: BookOpen },
      { id: 'videos', label: 'Video darslar', icon: PlayCircle },
      { id: 'games', label: 'O‘yinlar', icon: Gamepad2 },
      { id: 'assessments', label: 'Test va So‘rovnoma', icon: ClipboardCheck },
      { id: 'sandbox', label: 'Erkin Ijod', icon: Code },
      { id: 'groups', label: 'Sinf Chati', icon: MessageSquare },
      { id: 'ai', label: 'AI Ustoz', icon: Bot },
      { id: 'leaderboard', label: 'Reyting', icon: Trophy },
      { id: 'profile', label: 'Profil', icon: UserIcon },
    ],
    TEACHER: [
      { id: 'teacher', label: 'Nazorat Paneli', icon: GraduationCap },
      { id: 'groups', label: 'Guruhlar va Chat', icon: MessageSquare },
      { id: 'leaderboard', label: 'Sinf Reytingi', icon: Trophy },
      { id: 'ai', label: 'AI Metodist', icon: Bot },
      { id: 'courses', label: 'Kurslar', icon: BookOpen },
      { id: 'videos', label: 'Video darslar', icon: PlayCircle },
      { id: 'profile', label: 'Profil', icon: UserIcon },
    ],
    ADMIN: [
      { id: 'admin', label: 'Tizim Konsoli', icon: ShieldCheck },
      { id: 'groups', label: 'Guruhlar va Chat', icon: MessageSquare },
      { id: 'teacher', label: 'O‘qituvchi Tahlili', icon: GraduationCap },
      { id: 'ai', label: 'AI Yordamchi', icon: Bot },
      { id: 'leaderboard', label: 'Reyting', icon: Trophy },
      { id: 'profile', label: 'Profil', icon: UserIcon },
    ],
  };

  const roleBadgeText =
    user.role === 'ADMIN'
      ? 'ADMIN CONSOLE'
      : user.role === 'TEACHER'
      ? 'O‘QITUVCHI ISH STOLI'
      : 'O‘QUVCHI KABINETI';

  const navItems = roleNavMap[user.role];

  return (
    <div className="app-shell" style={{ minHeight: '100vh', display: 'flex', background: 'var(--ebony-deep)' }}>
      {/* Mobile Topbar */}
      <div className="mobile-topbar">
        <QadamLogo size={30} />
        <button
          className="btn-ghost"
          style={{ padding: '7px 10px' }}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Menyuni ochish"
        >
          {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 75 }}
        />
      )}

      {/* Role-Aware Sidebar */}
      <aside
        className={`app-sidebar ${mobileMenuOpen ? 'open' : ''}`}
        style={{
          width: '236px',
          flexShrink: 0,
          background: 'var(--ebony)',
          borderRight: '1px solid var(--ebony-border)',
          borderTop: user.role === 'ADMIN' ? '3px solid var(--sandy)' : undefined,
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
            }}
          >
            <QadamLogo size={34} />
          </div>

          <div
            style={{
              margin: '0 6px',
              padding: '5px 9px',
              borderRadius: '7px',
              background: 'var(--ebony-deep)',
              border: '1px solid var(--ebony-border)',
              fontSize: '10.5px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: user.role === 'STUDENT' ? 'var(--ink-muted)' : 'var(--sandy)',
            }}
          >
            {roleBadgeText}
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
                    borderRadius: '9px',
                    padding: '9px 12px',
                    fontWeight: isActive ? 700 : 500,
                    fontSize: '13.5px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    textAlign: 'left',
                    transition: 'all 0.14s ease',
                  }}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Utility Dock */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--ebony-border)', paddingTop: '12px' }}>
          <button
            onClick={() => setScreen('profile')}
            style={{
              width: '100%',
              background: screen === 'profile' ? 'var(--ebony-elevated)' : 'var(--ebony-deep)',
              border: `1px solid ${screen === 'profile' ? 'var(--sandy-border)' : 'var(--ebony-border)'}`,
              borderRadius: '10px',
              padding: '10px',
              textAlign: 'left',
              color: 'var(--ink)',
              display: 'flex',
              flexDirection: 'column',
              gap: '3px',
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
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span style={{ fontSize: '12px' }}>{theme === 'dark' ? 'Yorug‘' : 'Tungi'}</span>
            </button>
            <button
              className="btn-ghost"
              style={{ justifyContent: 'center', padding: '7px' }}
              onClick={handleLogout}
            >
              <LogOut size={14} />
              <span style={{ fontSize: '12px' }}>Chiqish</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Single-Purpose Screen Viewport */}
      <main className="app-main" style={{ flex: 1, minWidth: 0, padding: '24px 28px 40px', overflowY: 'auto' }}>
        {screen === 'courses' && !activeTask && (
          <div style={{ maxWidth: '1060px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700 }}>O‘quv kurslari ({targetGrade})</h1>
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

        {screen === 'profile' && <ProfileView onUserUpdated={(u) => setUser(u)} />}
      </main>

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
