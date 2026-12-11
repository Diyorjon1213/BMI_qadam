import * as Blockly from 'blockly';

let registered = false;

export const QADAM_BLOCKLY_THEME = Blockly.Theme.defineTheme('qadamEbony', {
  name: 'qadamEbony',
  base: Blockly.Themes.Zelos,
  componentStyles: {
    workspaceBackgroundColour: '#1e2430',
    toolboxBackgroundColour: '#212834',
    toolboxForegroundColour: '#f4f6fb',
    flyoutBackgroundColour: '#262e3c',
    flyoutForegroundColour: '#f4f6fb',
    flyoutOpacity: 0.96,
    scrollbarColour: '#4b5a73',
    insertionMarkerColour: '#feef4c',
    insertionMarkerOpacity: 0.45,
    cursorColour: '#feef4c',
  },
  fontStyle: {
    family: 'Plus Jakarta Sans, sans-serif',
    weight: '600',
    size: 12,
  },
});

export function registerScratchBlocks() {
  if (registered) return;
  registered = true;

  Blockly.defineBlocksWithJsonArray([
    // HODISALAR (#FFBF00)
    {
      type: 'scratch_when_flag',
      message0: '🚩 Yashil bayroq bosilganda',
      nextStatement: null,
      colour: '#D99B00',
      hat: 'cap',
      tooltip: 'Dastur yashil bayroq bosilganda ishga tushadi',
    },
    {
      type: 'scratch_when_key',
      message0: '⌨️ %1 tugmasi bosilganda',
      args0: [
        {
          type: 'field_dropdown',
          name: 'KEY',
          options: [
            ['bo‘shliq (Space)', 'SPACE'],
            ['yuqoriga ↑', 'UP'],
            ['o‘ngga →', 'RIGHT'],
            ['chapga ←', 'LEFT'],
          ],
        },
      ],
      nextStatement: null,
      colour: '#D99B00',
      hat: 'cap',
    },

    // HARAKAT (#4C97FF)
    {
      type: 'scratch_move',
      message0: '%1 qadam yur',
      args0: [{ type: 'field_number', name: 'STEPS', value: 60 }],
      previousStatement: null,
      nextStatement: null,
      colour: '#3B82F6',
      tooltip: 'Spraytni joriy yo‘nalishda siljitadi',
    },
    {
      type: 'scratch_turn_right',
      message0: '↻ o‘ngga %1 daraja buril',
      args0: [{ type: 'field_number', name: 'DEG', value: 90 }],
      previousStatement: null,
      nextStatement: null,
      colour: '#3B82F6',
    },
    {
      type: 'scratch_turn_left',
      message0: '↺ chapga %1 daraja buril',
      args0: [{ type: 'field_number', name: 'DEG', value: 90 }],
      previousStatement: null,
      nextStatement: null,
      colour: '#3B82F6',
    },
    {
      type: 'scratch_goto_xy',
      message0: 'x: %1 y: %2 nuqtaga bor',
      args0: [
        { type: 'field_number', name: 'X', value: 0 },
        { type: 'field_number', name: 'Y', value: 0 },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: '#3B82F6',
    },

    // KO'RINISH (#9966FF)
    {
      type: 'scratch_say',
      message0: '«%1» deb ayt',
      args0: [{ type: 'field_input', name: 'TEXT', text: 'Salom!' }],
      previousStatement: null,
      nextStatement: null,
      colour: '#8B5CF6',
    },
    {
      type: 'scratch_say_for',
      message0: '«%1» deb %2 soniya ayt',
      args0: [
        { type: 'field_input', name: 'TEXT', text: 'Assalomu alaykum!' },
        { type: 'field_number', name: 'SECS', value: 2, min: 0.2 },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: '#8B5CF6',
    },
    {
      type: 'scratch_change_size',
      message0: 'o‘lchamni %1 ga o‘zgartir',
      args0: [{ type: 'field_number', name: 'DELTA', value: 10 }],
      previousStatement: null,
      nextStatement: null,
      colour: '#8B5CF6',
    },
    {
      type: 'scratch_set_color',
      message0: 'qahramon rangini %1 qil',
      args0: [
        {
          type: 'field_dropdown',
          name: 'COLOR',
          options: [
            ['Sariq (#FEEF4C)', '#FEEF4C'],
            ['Yashil (#4ADE80)', '#4ADE80'],
            ['Moviy (#60A5FA)', '#60A5FA'],
            ['Pushti (#FB7185)', '#FB7185'],
            ['Oq (#F4F6FB)', '#F4F6FB'],
          ],
        },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: '#8B5CF6',
    },

    // BOSHQARUV (#FFAB19)
    {
      type: 'scratch_wait',
      message0: '%1 soniya kut',
      args0: [{ type: 'field_number', name: 'SECS', value: 0.5, min: 0.1 }],
      previousStatement: null,
      nextStatement: null,
      colour: '#EA8C00',
    },
    {
      type: 'scratch_repeat',
      message0: '%1 marta takrorla',
      args0: [{ type: 'field_number', name: 'TIMES', value: 4, min: 1, max: 60 }],
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      colour: '#EA8C00',
    },
    {
      type: 'scratch_if',
      message0: 'agar %1 bo‘lsa',
      args0: [{ type: 'input_value', name: 'COND', check: 'Boolean' }],
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      colour: '#EA8C00',
    },
    {
      type: 'scratch_if_else',
      message0: 'agar %1 bo‘lsa',
      args0: [{ type: 'input_value', name: 'COND', check: 'Boolean' }],
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      message2: 'aks holda',
      message3: '%1',
      args3: [{ type: 'input_statement', name: 'ELSE' }],
      previousStatement: null,
      nextStatement: null,
      colour: '#EA8C00',
    },

    // QALAM (#0FBD8C)
    {
      type: 'scratch_pen_down',
      message0: '✏️ Qalamni tushir',
      previousStatement: null,
      nextStatement: null,
      colour: '#0D9488',
    },
    {
      type: 'scratch_pen_up',
      message0: '✏️ Qalamni ko‘tar',
      previousStatement: null,
      nextStatement: null,
      colour: '#0D9488',
    },
    {
      type: 'scratch_pen_clear',
      message0: '🧹 Chizmani tozala',
      previousStatement: null,
      nextStatement: null,
      colour: '#0D9488',
    },
    {
      type: 'scratch_pen_color',
      message0: '🎨 Qalam rangini %1 qil',
      args0: [
        {
          type: 'field_dropdown',
          name: 'COLOR',
          options: [
            ['Quyosh sariq (#FEEF4C)', '#FEEF4C'],
            ['Yorqin moviy (#38BDF8)', '#38BDF8'],
            ['Zumrad (#4ADE80)', '#4ADE80'],
            ['Koral (#FB7185)', '#FB7185'],
            ['Oq (#FFFFFF)', '#FFFFFF'],
          ],
        },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: '#0D9488',
    },

    // O'ZGARUVCHILAR (#FF8C1A)
    {
      type: 'scratch_set_var',
      message0: '«%1» ni %2 ga o‘rnat',
      args0: [
        {
          type: 'field_dropdown',
          name: 'VAR',
          options: [
            ['ball', 'ball'],
            ['qadam', 'qadam'],
            ['hisob', 'hisob'],
          ],
        },
        { type: 'field_number', name: 'VAL', value: 0 },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: '#EA580C',
    },
    {
      type: 'scratch_change_var',
      message0: '«%1» ni %2 ga o‘zgartir',
      args0: [
        {
          type: 'field_dropdown',
          name: 'VAR',
          options: [
            ['ball', 'ball'],
            ['qadam', 'qadam'],
            ['hisob', 'hisob'],
          ],
        },
        { type: 'field_number', name: 'DELTA', value: 1 },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: '#EA580C',
    },
    {
      type: 'scratch_get_var',
      message0: 'o‘zgaruvchi «%1»',
      args0: [
        {
          type: 'field_dropdown',
          name: 'VAR',
          options: [
            ['ball', 'ball'],
            ['qadam', 'qadam'],
            ['hisob', 'hisob'],
          ],
        },
      ],
      output: 'Number',
      colour: '#EA580C',
    },

    // OPERATORLAR (#59C059)
    {
      type: 'scratch_compare',
      message0: '%1 %2 %3',
      args0: [
        { type: 'input_value', name: 'A', check: 'Number' },
        {
          type: 'field_dropdown',
          name: 'OP',
          options: [
            ['>', 'GT'],
            ['<', 'LT'],
            ['=', 'EQ'],
          ],
        },
        { type: 'input_value', name: 'B', check: 'Number' },
      ],
      inputsInline: true,
      output: 'Boolean',
      colour: '#16A34A',
    },
    {
      type: 'scratch_number',
      message0: '%1',
      args0: [{ type: 'field_number', name: 'NUM', value: 2 }],
      output: 'Number',
      colour: '#16A34A',
    },
  ]);
}

interface ToolboxCategory {
  kind: 'category';
  name: string;
  colour: string;
  contents: { kind: 'block'; type: string }[];
}

const ALL_CATEGORIES: ToolboxCategory[] = [
  {
    kind: 'category',
    name: 'Hodisalar',
    colour: '#D99B00',
    contents: [
      { kind: 'block', type: 'scratch_when_flag' },
      { kind: 'block', type: 'scratch_when_key' },
    ],
  },
  {
    kind: 'category',
    name: 'Harakat',
    colour: '#3B82F6',
    contents: [
      { kind: 'block', type: 'scratch_move' },
      { kind: 'block', type: 'scratch_turn_right' },
      { kind: 'block', type: 'scratch_turn_left' },
      { kind: 'block', type: 'scratch_goto_xy' },
    ],
  },
  {
    kind: 'category',
    name: 'Ko‘rinish',
    colour: '#8B5CF6',
    contents: [
      { kind: 'block', type: 'scratch_say' },
      { kind: 'block', type: 'scratch_say_for' },
      { kind: 'block', type: 'scratch_change_size' },
      { kind: 'block', type: 'scratch_set_color' },
    ],
  },
  {
    kind: 'category',
    name: 'Boshqaruv',
    colour: '#EA8C00',
    contents: [
      { kind: 'block', type: 'scratch_repeat' },
      { kind: 'block', type: 'scratch_wait' },
      { kind: 'block', type: 'scratch_if' },
      { kind: 'block', type: 'scratch_if_else' },
    ],
  },
  {
    kind: 'category',
    name: 'Qalam',
    colour: '#0D9488',
    contents: [
      { kind: 'block', type: 'scratch_pen_down' },
      { kind: 'block', type: 'scratch_pen_up' },
      { kind: 'block', type: 'scratch_pen_color' },
      { kind: 'block', type: 'scratch_pen_clear' },
    ],
  },
  {
    kind: 'category',
    name: 'O‘zgaruvchilar',
    colour: '#EA580C',
    contents: [
      { kind: 'block', type: 'scratch_set_var' },
      { kind: 'block', type: 'scratch_change_var' },
      { kind: 'block', type: 'scratch_get_var' },
    ],
  },
  {
    kind: 'category',
    name: 'Operatorlar',
    colour: '#16A34A',
    contents: [
      { kind: 'block', type: 'scratch_compare' },
      { kind: 'block', type: 'scratch_number' },
    ],
  },
];

export function buildToolbox(allowedBlocks?: string[]) {
  if (!allowedBlocks || allowedBlocks.length === 0) {
    return { kind: 'categoryToolbox', contents: ALL_CATEGORIES };
  }
  const allowSet = new Set(allowedBlocks);
  const filtered = ALL_CATEGORIES.map((cat) => ({
    ...cat,
    contents: cat.contents.filter((b) => allowSet.has(b.type)),
  })).filter((cat) => cat.contents.length > 0);

  return { kind: 'categoryToolbox', contents: filtered.length > 0 ? filtered : ALL_CATEGORIES };
}
