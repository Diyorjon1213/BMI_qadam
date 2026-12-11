export interface User {
  id: string;
  login: string;
  fullName: string;
  role: 'STUDENT' | 'TEACHER' | 'ADMIN';
  xp: number;
  level: number;
  badges: string[];
}

export interface VideoChapter {
  time: string;
  label: string;
}

export interface EvalRule {
  id: string;
  label: string;
  kind: 'requires' | 'forbids' | 'minBlocks' | 'behavior';
  feature: string;
  weight: number;
  hints: string[];
}

export interface TaskItem {
  id: string;
  lessonId: string;
  title: string;
  statement: string;
  steps: string[];
  starterProject?: string | null;
  allowedBlocks: string[];
  rules: EvalRule[];
  xpReward: number;
  difficulty: string;
  order: number;
  bestScore: number | null;
}

export interface LessonItem {
  id: string;
  moduleId: string;
  title: string;
  theory: string;
  videoUrl?: string | null;
  videoChapters: VideoChapter[];
  durationMinutes: number;
  order: number;
  videoCompleted: boolean;
  tasks: TaskItem[];
}

export interface ModuleItem {
  id: string;
  title: string;
  description: string;
  order: number;
  icon: string;
  lessons: LessonItem[];
}

export interface SubmissionResult {
  submissionId: string;
  attempt: number;
  score: number;
  xpEarned: number;
  userXp: number;
  userLevel: number;
  profile: {
    blockCount: number;
    sequence: boolean;
    loops: boolean;
    conditionals: boolean;
    variables: boolean;
    pen: boolean;
  };
  feedback: {
    praise: string[];
    hints: string[];
    passedRules: string[];
    failedRules: string[];
    ctScore: number;
  };
}
