const LOOP_TYPES = new Set(['scratch_repeat', 'scratch_forever', 'scratch_repeat_until']);
const COND_TYPES = new Set(['scratch_if', 'scratch_if_else']);
const EVENT_TYPES = new Set(['scratch_when_flag', 'scratch_when_key', 'scratch_when_broadcast']);
const MOTION_TYPES = new Set(['scratch_move', 'scratch_turn_right', 'scratch_turn_left', 'scratch_goto_xy', 'scratch_glide']);
const LOOKS_TYPES = new Set(['scratch_say', 'scratch_say_for', 'scratch_change_size', 'scratch_set_color']);
const PEN_TYPES = new Set(['scratch_pen_down', 'scratch_pen_up', 'scratch_pen_clear', 'scratch_pen_color']);
const VAR_TYPES = new Set(['scratch_set_var', 'scratch_change_var', 'scratch_get_var']);

function walkBlock(block, insideControl, profile, eventCounts, isTopLevel) {
  if (!block || typeof block !== 'object') return;
  const type = block.type || '';
  if (type) {
    profile.blockCount += 1;
    profile.opcodes.push(type);
  }
  if (block.next?.block) profile.sequence = true;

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
    for (const inputVal of Object.values(block.inputs)) {
      if (inputVal?.block) {
        walkBlock(inputVal.block, insideControl || isLoop || isCond, profile, eventCounts, false);
      }
    }
  }
  if (block.next?.block) {
    walkBlock(block.next.block, insideControl, profile, eventCounts, false);
  }
}

export function analyzeWorkspace(workspaceJson) {
  const profile = {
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

  const eventCounts = new Map();
  for (const topBlock of blocks) {
    walkBlock(topBlock, false, profile, eventCounts, true);
  }
  return profile;
}

function checkFeature(profile, feature) {
  if (feature === 'events') return profile.events.length > 0;
  if (feature.startsWith('opcode:')) return profile.opcodes.includes(feature.slice(7));
  const val = profile[feature];
  return Array.isArray(val) ? val.length > 0 : Boolean(val);
}

export function evaluateSubmission(workspaceJson, rules, attempt, behavior = {}) {
  const profile = analyzeWorkspace(workspaceJson);
  const passed = [];
  const failed = [];

  for (const r of rules) {
    let ok = false;
    if (r.kind === 'requires') ok = checkFeature(profile, r.feature);
    else if (r.kind === 'forbids') ok = !checkFeature(profile, r.feature);
    else if (r.kind === 'minBlocks') ok = profile.blockCount >= (Number(r.feature) || 1);
    else if (r.kind === 'behavior') ok = Boolean(behavior[r.feature]);
    (ok ? passed : failed).push(r);
  }

  const totalWeight = rules.reduce((sum, r) => sum + r.weight, 0);
  const gotWeight = passed.reduce((sum, r) => sum + r.weight, 0);
  const score = totalWeight > 0 ? Math.round((gotWeight / totalWeight) * 100) : profile.blockCount > 0 ? 100 : 0;

  failed.sort((a, b) => b.weight - a.weight);
  const hintLevel = Math.min(Math.max(1, attempt) - 1, 2);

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

  return {
    score,
    profile,
    feedback: {
      praise: passed.map((r) => `Ajoyib! «${r.label}» mezoni muvaffaqiyatli bajarildi.`),
      hints: failed.slice(0, 3).map((r) =>
        r.hints?.length ? r.hints[Math.min(hintLevel, r.hints.length - 1)] : `«${r.label}» shartini tekshirib ko‘ring.`
      ),
      passedRules: passed.map((r) => r.label),
      failedRules: failed.map((r) => r.label),
      ctScore,
    },
  };
}
