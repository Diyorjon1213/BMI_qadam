export interface PenSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

export interface SpriteState {
  x: number; // -200..200
  y: number; // -150..150
  angle: number; // degrees, 0 = right
  size: number; // 100 = normal
  color: string;
  speech: string;
  penDown: boolean;
  penColor: string;
  segments: PenSegment[];
  variables: Record<string, number>;
}

export interface RunBehavior {
  moved: boolean;
  distance: number;
  spoke: boolean;
  drew: boolean;
  turned: boolean;
}

export function createInitialSpriteState(startX = 0, startY = 0): SpriteState {
  return {
    x: startX,
    y: startY,
    angle: 0,
    size: 100,
    color: '#FEEF4C',
    speech: '',
    penDown: false,
    penColor: '#FEEF4C',
    segments: [],
    variables: { ball: 0, qadam: 0, hisob: 0 },
  };
}

// ==================== PSEUDOCODE GENERATOR ====================
function exprToPseudo(block: any): string {
  if (!block) return '0';
  switch (block.type) {
    case 'scratch_get_var':
      return block.fields?.VAR || 'ball';
    case 'scratch_number':
      return String(block.fields?.NUM ?? 0);
    case 'scratch_compare': {
      const a = exprToPseudo(block.inputs?.A?.block);
      const b = exprToPseudo(block.inputs?.B?.block);
      const opMap: Record<string, string> = { GT: '>', LT: '<', EQ: '==' };
      return `${a} ${opMap[block.fields?.OP] || '>'} ${b}`;
    }
    default:
      return 'shart';
  }
}

function blockToPseudo(block: any, indent = 0): string[] {
  if (!block) return [];
  const pad = '  '.repeat(indent);
  const lines: string[] = [];

  switch (block.type) {
    case 'scratch_when_flag':
      lines.push(`${pad}funksiya yashilBayroqBosilganda():`);
      if (block.next?.block) {
        lines.push(...blockToPseudo(block.next.block, indent + 1));
      }
      return lines;
    case 'scratch_when_key':
      lines.push(`${pad}funksiya tugmaBosilganda("${block.fields?.KEY || 'SPACE'}"):`);
      if (block.next?.block) {
        lines.push(...blockToPseudo(block.next.block, indent + 1));
      }
      return lines;
    case 'scratch_move':
      lines.push(`${pad}yur(${block.fields?.STEPS ?? 10});`);
      break;
    case 'scratch_turn_right':
      lines.push(`${pad}onggaBuril(${block.fields?.DEG ?? 90});`);
      break;
    case 'scratch_turn_left':
      lines.push(`${pad}chapgaBuril(${block.fields?.DEG ?? 90});`);
      break;
    case 'scratch_goto_xy':
      lines.push(`${pad}nuqtagaBor(${block.fields?.X ?? 0}, ${block.fields?.Y ?? 0});`);
      break;
    case 'scratch_say':
      lines.push(`${pad}ayt("${block.fields?.TEXT ?? ''}");`);
      break;
    case 'scratch_say_for':
      lines.push(`${pad}ayt("${block.fields?.TEXT ?? ''}", ${block.fields?.SECS ?? 2}s);`);
      break;
    case 'scratch_change_size':
      lines.push(`${pad}olchamOzgartir(${block.fields?.DELTA ?? 10});`);
      break;
    case 'scratch_set_color':
      lines.push(`${pad}rangOrnat("${block.fields?.COLOR ?? '#FEEF4C'}");`);
      break;
    case 'scratch_wait':
      lines.push(`${pad}kut(${block.fields?.SECS ?? 0.5}s);`);
      break;
    case 'scratch_repeat':
      lines.push(`${pad}takrorla (${block.fields?.TIMES ?? 4} marta) {`);
      if (block.inputs?.DO?.block) {
        lines.push(...blockToPseudo(block.inputs.DO.block, indent + 1));
      }
      lines.push(`${pad}}`);
      break;
    case 'scratch_if':
      lines.push(`${pad}agar (${exprToPseudo(block.inputs?.COND?.block)}) {`);
      if (block.inputs?.DO?.block) {
        lines.push(...blockToPseudo(block.inputs.DO.block, indent + 1));
      }
      lines.push(`${pad}}`);
      break;
    case 'scratch_if_else':
      lines.push(`${pad}agar (${exprToPseudo(block.inputs?.COND?.block)}) {`);
      if (block.inputs?.DO?.block) {
        lines.push(...blockToPseudo(block.inputs.DO.block, indent + 1));
      }
      lines.push(`${pad}} aksHolda {`);
      if (block.inputs?.ELSE?.block) {
        lines.push(...blockToPseudo(block.inputs.ELSE.block, indent + 1));
      }
      lines.push(`${pad}}`);
      break;
    case 'scratch_pen_down':
      lines.push(`${pad}qalamTushir();`);
      break;
    case 'scratch_pen_up':
      lines.push(`${pad}qalamKotar();`);
      break;
    case 'scratch_pen_clear':
      lines.push(`${pad}chizmaniTozala();`);
      break;
    case 'scratch_pen_color':
      lines.push(`${pad}qalamRangi("${block.fields?.COLOR ?? '#FEEF4C'}");`);
      break;
    case 'scratch_set_var':
      lines.push(`${pad}${block.fields?.VAR ?? 'ball'} = ${block.fields?.VAL ?? 0};`);
      break;
    case 'scratch_change_var':
      lines.push(`${pad}${block.fields?.VAR ?? 'ball'} += ${block.fields?.DELTA ?? 1};`);
      break;
    default:
      break;
  }

  if (block.next?.block) {
    lines.push(...blockToPseudo(block.next.block, indent));
  }
  return lines;
}

export function generatePseudocode(workspaceJson: any): string {
  const topBlocks = workspaceJson?.blocks?.blocks;
  if (!Array.isArray(topBlocks) || topBlocks.length === 0) {
    return '// Ish maydoniga bloklarni joylang...\n// Bu yerda matnli psevdokod avtomatik paydo bo‘ladi.';
  }
  return topBlocks.map((b: any) => blockToPseudo(b, 0).join('\n')).join('\n\n');
}

// ==================== ASYNC VM RUNNER ====================
function evalNumber(block: any, state: SpriteState): number {
  if (!block) return 0;
  if (block.type === 'scratch_number') return Number(block.fields?.NUM ?? 0);
  if (block.type === 'scratch_get_var') {
    const name = block.fields?.VAR || 'ball';
    return state.variables[name] ?? 0;
  }
  return 0;
}

function evalBool(block: any, state: SpriteState): boolean {
  if (!block) return false;
  if (block.type === 'scratch_compare') {
    const a = evalNumber(block.inputs?.A?.block, state);
    const b = evalNumber(block.inputs?.B?.block, state);
    const op = block.fields?.OP || 'GT';
    if (op === 'GT') return a > b;
    if (op === 'LT') return a < b;
    if (op === 'EQ') return a === b;
  }
  return false;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runWorkspaceScript(
  workspaceJson: any,
  initialState: SpriteState,
  onUpdate: (state: SpriteState) => void,
  signal: { cancelled: boolean }
): Promise<{ finalState: SpriteState; behavior: RunBehavior }> {
  const state: SpriteState = {
    ...initialState,
    segments: [...initialState.segments],
    variables: { ...initialState.variables },
  };
  const behavior: RunBehavior = {
    moved: false,
    distance: 0,
    spoke: false,
    drew: false,
    turned: false,
  };

  let stepBudget = 300; // infinite loop guard

  const emit = () => {
    onUpdate({
      ...state,
      segments: [...state.segments],
      variables: { ...state.variables },
    });
  };

  async function execBlock(block: any): Promise<void> {
    let cur = block;
    while (cur && !signal.cancelled && stepBudget > 0) {
      stepBudget -= 1;
      switch (cur.type) {
        case 'scratch_when_flag':
        case 'scratch_when_key':
          break;
        case 'scratch_move': {
          const steps = Number(cur.fields?.STEPS ?? 0);
          const rad = (state.angle * Math.PI) / 180;
          const nx = Math.max(-185, Math.min(185, state.x + Math.cos(rad) * steps));
          const ny = Math.max(-135, Math.min(135, state.y + Math.sin(rad) * steps));
          if (state.penDown) {
            state.segments.push({ x1: state.x, y1: state.y, x2: nx, y2: ny, color: state.penColor });
            behavior.drew = true;
          }
          state.x = nx;
          state.y = ny;
          behavior.moved = true;
          behavior.distance += Math.abs(steps);
          emit();
          await delay(140);
          break;
        }
        case 'scratch_turn_right': {
          state.angle = (state.angle - Number(cur.fields?.DEG ?? 90)) % 360;
          behavior.turned = true;
          emit();
          await delay(90);
          break;
        }
        case 'scratch_turn_left': {
          state.angle = (state.angle + Number(cur.fields?.DEG ?? 90)) % 360;
          behavior.turned = true;
          emit();
          await delay(90);
          break;
        }
        case 'scratch_goto_xy': {
          const nx = Math.max(-185, Math.min(185, Number(cur.fields?.X ?? 0)));
          const ny = Math.max(-135, Math.min(135, Number(cur.fields?.Y ?? 0)));
          if (state.penDown) {
            state.segments.push({ x1: state.x, y1: state.y, x2: nx, y2: ny, color: state.penColor });
            behavior.drew = true;
          }
          state.x = nx;
          state.y = ny;
          behavior.moved = true;
          emit();
          await delay(120);
          break;
        }
        case 'scratch_say': {
          state.speech = String(cur.fields?.TEXT ?? '');
          behavior.spoke = true;
          emit();
          await delay(250);
          break;
        }
        case 'scratch_say_for': {
          state.speech = String(cur.fields?.TEXT ?? '');
          behavior.spoke = true;
          emit();
          await delay(Math.min(3000, Math.max(250, Number(cur.fields?.SECS ?? 1) * 700)));
          state.speech = '';
          emit();
          break;
        }
        case 'scratch_change_size': {
          state.size = Math.max(40, Math.min(200, state.size + Number(cur.fields?.DELTA ?? 10)));
          emit();
          await delay(90);
          break;
        }
        case 'scratch_set_color': {
          state.color = String(cur.fields?.COLOR ?? '#FEEF4C');
          emit();
          await delay(80);
          break;
        }
        case 'scratch_wait': {
          await delay(Math.min(2500, Math.max(100, Number(cur.fields?.SECS ?? 0.5) * 600)));
          break;
        }
        case 'scratch_repeat': {
          const times = Math.min(40, Math.max(0, Number(cur.fields?.TIMES ?? 1)));
          for (let i = 0; i < times && !signal.cancelled && stepBudget > 0; i++) {
            if (cur.inputs?.DO?.block) {
              await execBlock(cur.inputs.DO.block);
            }
          }
          break;
        }
        case 'scratch_if': {
          if (evalBool(cur.inputs?.COND?.block, state) && cur.inputs?.DO?.block) {
            await execBlock(cur.inputs.DO.block);
          }
          break;
        }
        case 'scratch_if_else': {
          if (evalBool(cur.inputs?.COND?.block, state)) {
            if (cur.inputs?.DO?.block) await execBlock(cur.inputs.DO.block);
          } else if (cur.inputs?.ELSE?.block) {
            await execBlock(cur.inputs.ELSE.block);
          }
          break;
        }
        case 'scratch_pen_down': {
          state.penDown = true;
          emit();
          break;
        }
        case 'scratch_pen_up': {
          state.penDown = false;
          emit();
          break;
        }
        case 'scratch_pen_clear': {
          state.segments = [];
          emit();
          break;
        }
        case 'scratch_pen_color': {
          state.penColor = String(cur.fields?.COLOR ?? '#FEEF4C');
          emit();
          break;
        }
        case 'scratch_set_var': {
          const name = cur.fields?.VAR || 'ball';
          state.variables[name] = Number(cur.fields?.VAL ?? 0);
          emit();
          await delay(70);
          break;
        }
        case 'scratch_change_var': {
          const name = cur.fields?.VAR || 'ball';
          state.variables[name] = (state.variables[name] ?? 0) + Number(cur.fields?.DELTA ?? 1);
          emit();
          await delay(70);
          break;
        }
        default:
          break;
      }
      cur = cur.next?.block;
    }
  }

  const topBlocks = workspaceJson?.blocks?.blocks;
  if (Array.isArray(topBlocks)) {
    const flagScripts = topBlocks.filter((b: any) => b.type === 'scratch_when_flag');
    const scriptsToRun = flagScripts.length > 0 ? flagScripts : topBlocks;
    emit();
    for (const script of scriptsToRun) {
      if (signal.cancelled) break;
      await execBlock(script);
    }
  }

  emit();
  return { finalState: state, behavior };
}
