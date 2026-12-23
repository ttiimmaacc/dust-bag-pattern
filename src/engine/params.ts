import type { Params } from './types';

export const DEFAULT_PARAMS: Params = {
  build: 'one',
  dia: 360,
  neckDia: 70,
  length: 621,
  neckLen: 80,
  shoulderLen: 100,
  zip: 'edge',
  zipArc: 270,
  dustFlap: true,
  window: true,
  winLen: 325,
  winWid: 35,
  winStart: 60,
  seam: 10,
  zipSeam: 15,
  zipGap: 10,
  casing: 20,
  under: 10,
  cordDia: 4,
  outletMin: 62,
  outletMax: 62,
  fabricWidth: 760,
};
export const OWNER_PARAMS = DEFAULT_PARAMS;

/** Defaults that were estimated from the photo or assumed. They read NOT MEASURED until changed. */
export const PLACEHOLDERS: [keyof Params, string][] = [
  ['neckLen', 'Neck length'],
  ['shoulderLen', 'Shoulder length'],
  ['winLen', 'Window length'],
  ['winWid', 'Window width'],
  ['winStart', 'Window start'],
];

export interface NumberField {
  kind: 'number';
  key: keyof Params;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint?: string;
  when?: (p: Params) => boolean;
}
export type Field =
  | NumberField
  | { kind: 'text'; key: keyof Params; label: string; hint?: string; when?: (p: Params) => boolean }
  | { kind: 'select'; key: keyof Params; label: string; hint?: string; options: { value: string; label: string }[]; when?: (p: Params) => boolean }
  | { kind: 'toggle'; key: keyof Params; label: string; hint?: string; when?: (p: Params) => boolean };

const n = (key: keyof Params, label: string, min: number, max: number, step: number, unit = 'mm', hint?: string, when?: (p: Params) => boolean): NumberField => ({ kind: 'number', key, label, min, max, step, unit, hint, when });
const pc = (p: Params) => p.build === 'pieces';
const win = (p: Params) => pc(p) && p.window;

export const FIELD_GROUPS: { title: string; fields: Field[]; when?: (p: Params) => boolean }[] = [
  {
    title: 'Bag size',
    fields: [
      { kind: 'select', key: 'build', label: 'How to make it', options: [{ value: 'one', label: 'One cut, clamped on' }, { value: 'pieces', label: 'Pattern pieces' }] },
      n('dia', 'Body diameter', 150, 600, 1, 'mm', 'Finished, seam to seam, bag full.'),
      n('length', 'Overall length', 300, 1200, 1, 'mm', 'Neck opening edge to end seam.', pc),
      n('neckDia', 'Neck diameter', 60, 300, 1, 'mm', 'Across the neck, cord not pulled.'),
      n('neckLen', 'Neck length', 40, 200, 1, 'mm', 'Opening edge to shoulder seam. Not measured.'),
      n('shoulderLen', 'Shoulder length', 30, 300, 1, 'mm', 'Along the centre line. Not measured.'),
    ],
  },
  {
    title: 'Zip',
    when: pc,
    fields: [
      { kind: 'select', key: 'zip', label: 'Zip position', options: [{ value: 'edge', label: 'Around the outer edge' }, { value: 'across', label: 'Across the end' }] },
      n('zipArc', 'Edge zip opening', 180, 330, 5, '°', 'The rest of the circle is the hinge.', (p) => p.zip === 'edge'),
      { kind: 'toggle', key: 'dustFlap', label: 'Dust flap over the teeth', when: (p) => p.zip === 'across' },
    ],
  },
  {
    title: 'Window',
    when: pc,
    fields: [
      { kind: 'toggle', key: 'window', label: 'Clear window' },
      n('winLen', 'Opening length', 50, 700, 1, 'mm', 'Not measured.', win),
      n('winWid', 'Opening width', 20, 150, 1, 'mm', 'Not measured.', win),
      n('winStart', 'From shoulder seam', 15, 300, 1, 'mm', 'Not measured.', win),
    ],
  },
  {
    title: 'Sewing',
    fields: [
      n('seam', 'Seam allowance', 6, 20, 1),
      n('zipSeam', 'Zip edge allowance', 12, 25, 1),
      n('zipGap', 'Zip showing', 6, 16, 1),
      n('casing', 'Cord casing', 10, 40, 1),
      n('under', 'Casing turn under', 5, 15, 1),
      n('cordDia', 'Cord diameter', 2, 10, 0.5),
    ],
  },
  {
    title: 'Outlet and fabric',
    fields: [
      n('outletMin', 'Smallest outlet', 50, 250, 0.1, 'mm', 'Yours is 62.'),
      n('outletMax', 'Largest outlet', 50, 250, 0.1, 'mm', 'Same as smallest for one machine.'),
      n('fabricWidth', 'Fabric width', 500, 3000, 10, 'mm', 'Your roll: 760 wide, 3960 long.'),
    ],
  },
];

export const visibleFields = (p: Params): Field[] => FIELD_GROUPS.filter((g) => !g.when || g.when(p)).flatMap((g) => g.fields.filter((f) => !f.when || f.when(p)));

export interface Preset { name: string; params: Params }
export const BUILT_IN_PRESETS: Preset[] = [
  { name: 'One cut, 62 outlet', params: DEFAULT_PARAMS },
  { name: '360, zip around the edge', params: { ...DEFAULT_PARAMS, build: 'pieces' } },
  { name: '360, zip across the end', params: { ...DEFAULT_PARAMS, build: 'pieces', zip: 'across' } },
  { name: '360, no window', params: { ...DEFAULT_PARAMS, build: 'pieces', window: false } },
];
