export interface AlgorithmicProfile {
  blockCount: number;
  sequence: boolean;
  loops: boolean;
  conditionals: boolean;
  nested: boolean;
  variables: boolean;
  events: string[];
  motion: boolean;
  looks: boolean;
  pen: boolean;
  broadcasts: boolean;
  parallelism: boolean;
  opcodes: string[];
}

export interface EvalRule {
  id: string;
  label: string;
  kind: 'requires' | 'forbids' | 'minBlocks' | 'behavior';
  feature: string;
  weight: number;
  hints: string[];
}

export interface BehaviorResult {
  moved?: boolean;
  distance?: number;
  spoke?: boolean;
  drew?: boolean;
  reachedGoal?: boolean;
  turned?: boolean;
  [key: string]: boolean | number | undefined;
}

export interface EvalFeedback {
  praise: string[];
  hints: string[];
  passedRules: string[];
  failedRules: string[];
  ctScore: number;
}

const LOOP_TYPES = new Set(['scratch_repeat', 'scratch_forever', 'scratch_repeat_until']);
const COND_TYPES = new Set(['scratch_if', 'scratch_if_else']);
const EVENT_TYPES = new Set(['scratch_when_flag', 'scratch_when_key', 'scratch_when_broadcast']);
const MOTION_TYPES = new Set([
  'scratch_move',
  'scratch_turn_right',
  'scratch_turn_left',
  'scratch_goto_xy',
  'scratch_glide',
]);
const LOOKS_TYPES = new Set(['scratch_say', 'scratch_say_for', 'scratch_change_size', 'scratch_set_color']);
const PEN_TYPES = new Set(['scratch_pen_down', 'scratch_pen_up', 'scratch_pen_clear', 'scratch_pen_color']);
const VAR_TYPES = new Set(['scratch_set_var', 'scratch_change_var', 'scratch_get_var']);

function walkBlock(
  block: any,
  insideControl: boolean,
  profile: AlgorithmicProfile,
  eventCounts: Map<string, number>,
  isTopLevel: boolean
) {
  if (!block || typeof block !== 'object') return;
  const type: string = block.type || '';
  if (type) {
    profile.blockCount += 1;
    profile.opcodes.push(type);
  }

  if (block.next?.block) {
    profile.sequence = true;
  }

  const isLoop = LOOP_TYPES.has(type);
  const isCond = COND_TYPES.has(type);

  if (isLoop) profile.loops = true;
  if (isCond) profile.conditionals = true;
  if ((isLoop || isCond) && insideControl) profile.nested = true;
  if (MOTION_TYPES.has(type)) profile.motion = true;
  if (LOOKS_TYPES.has(type)) profile.looks = true;
  if (PEN_TYPES.has(type)) profile.pen = true;
  if (VAR_TYPES.has(type)) profile.variables = true;
  if (type === 'scratch_broadcast' || type === 'scratch_when_broadcast') profile.broadcasts = true;

  if (isTopLevel && EVENT_TYPES.has(type)) {
    if (!profile.events.includes(type)) profile.events.push(type);
    const nextCount = (eventCounts.get(type) ?? 0) + 1;
    eventCounts.set(type, nextCount);
    if (nextCount > 1) profile.parallelism = true;
  }

  if (block.inputs && typeof block.inputs === 'object') {
    for (const inputVal of Object.values(block.inputs) as any[]) {
      if (inputVal?.block) {
        walkBlock(inputVal.block, insideControl || isLoop || isCond, profile, eventCounts, false);
      }
      if (inputVal?.shadow && !inputVal?.block) {
        // shadows are default value inputs, not user blocks
      }
    }
  }

  if (block.next?.block) {
    walkBlock(block.next.block, insideControl, profile, eventCounts, false);
  }
}

export function analyzeWorkspace(workspaceJson: any): AlgorithmicProfile {
  const profile: AlgorithmicProfile = {
    blockCount: 0,
    sequence: false,
    loops: false,
    conditionals: false,
    nested: false,
    variables: false,
    events: [],
    motion: false,
    looks: false,
    pen: false,
    broadcasts: false,
    parallelism: false,
    opcodes: [],
  };

  const blocks = workspaceJson?.blocks?.blocks;
  if (!Array.isArray(blocks)) return profile;

  const eventCounts = new Map<string, number>();
  for (const topBlock of blocks) {
    walkBlock(topBlock, false, profile, eventCounts, true);
  }

  return profile;
}

function checkFeature(profile: AlgorithmicProfile, feature: string): boolean {
  if (feature === 'events') return profile.events.length > 0;
  if (feature.startsWith('opcode:')) {
    const code = feature.slice(7);
    return profile.opcodes.includes(code);
  }
  const val = (profile as any)[feature];
  if (Array.isArray(val)) return val.length > 0;
  return Boolean(val);
}

export function evaluateSubmission(
  workspaceJson: any,
  rules: EvalRule[],
  attempt: number,
  behavior: BehaviorResult = {}
): { score: number; profile: AlgorithmicProfile; feedback: EvalFeedback } {
  const profile = analyzeWorkspace(workspaceJson);

  const passed: EvalRule[] = [];
  const failed: EvalRule[] = [];

  for (const r of rules) {
    let ok = false;
    if (r.kind === 'requires') {
      ok = checkFeature(profile, r.feature);
    } else if (r.kind === 'forbids') {
      ok = !checkFeature(profile, r.feature);
    } else if (r.kind === 'minBlocks') {
      const min = Number(r.feature) || 1;
      ok = profile.blockCount >= min;
    } else if (r.kind === 'behavior') {
      ok = Boolean(behavior[r.feature]);
    }
    (ok ? passed : failed).push(r);
  }

  const totalWeight = rules.reduce((sum, r) => sum + r.weight, 0);
  const gotWeight = passed.reduce((sum, r) => sum + r.weight, 0);
  const score = totalWeight > 0 ? Math.round((gotWeight / totalWeight) * 100) : profile.blockCount > 0 ? 100 : 0;

  failed.sort((a, b) => b.weight - a.weight);
  const safeAttempt = Math.max(1, attempt);
  const hintLevel = Math.min(safeAttempt - 1, 2);

  // Computational thinking index (0..100)
  const ctParts = [
    profile.events.length > 0,
    profile.sequence,
    profile.loops,
    profile.conditionals,
    profile.variables,
    profile.nested,
    profile.motion || profile.looks || profile.pen,
  ];
  const ctScore = Math.round((ctParts.filter(Boolean).length / ctParts.length) * 100);

  const feedback: EvalFeedback = {
    praise: passed.map((r) => `Ajoyib! «${r.label}» mezoni muvaffaqiyatli bajarildi.`),
    hints: failed.slice(0, 3).map((r) => {
      if (!r.hints || r.hints.length === 0) {
        return `«${r.label}» shartini tekshirib ko‘ring.`;
      }
      return r.hints[Math.min(hintLevel, r.hints.length - 1)];
    }),
    passedRules: passed.map((r) => r.label),
    failedRules: failed.map((r) => r.label),
    ctScore,
  };

  return { score, profile, feedback };
}
