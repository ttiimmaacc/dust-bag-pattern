export interface Params {
  build: 'one' | 'pieces';
  dia: number;
  neckDia: number;
  length: number;
  neckLen: number;
  shoulderLen: number;
  zip: 'edge' | 'across';
  zipArc: number;
  dustFlap: boolean;
  window: boolean;
  winLen: number;
  winWid: number;
  winStart: number;
  seam: number;
  zipSeam: number;
  zipGap: number;
  casing: number;
  under: number;
  cordDia: number;
  outletMin: number;
  outletMax: number;
  fabricWidth: number;
}

export type Pt = [number, number];
export type ShapeStyle = 'solid' | 'cut' | 'thin' | 'dashed';
export interface DShape { pts: Pt[]; closed: boolean; style: ShapeStyle; holes?: Pt[][] }
export interface DDim { side: 'left' | 'right' | 'top' | 'bottom'; a: number; b: number; level: number; text?: string }
export interface Drawing {
  key: string;
  title: string;
  subtitle: string;
  bounds: { x0: number; y0: number; x1: number; y1: number };
  shapes: DShape[];
  dims: DDim[];
  labels?: { x: number; y: number; text: string }[];
}

export type LineStyle = 'cut' | 'stitch' | 'fold' | 'mark' | 'zip';
export interface PLine { pts: Pt[]; style: LineStyle }
export interface PText { x: number; y: number; s: string; size: number; angle: number }
export interface Piece {
  code: string;
  name: string;
  qty: number;
  onFold: boolean;
  material: 'fabric' | 'vinyl';
  /** Printed as a full-size template. Plain rectangles are ruled out from their sizes instead. */
  template: boolean;
  lines: PLine[];
  texts: PText[];
  /** Size of one cut piece opened out flat. */
  w: number;
  h: number;
  note: string;
}

/** The single-rectangle bag: side seam, far end sewn flat, open end clamped on the outlet. */
export interface OneCut { w: number; h: number }

export interface Issue {
  rule: string;
  level: 'error' | 'warning';
  message: string;
  fields: string[];
  fix?: { label: string; patch: Partial<Params> };
}

export interface Geometry {
  R: number;
  r: number;
  body: number;
  slant: number;
  rIn: number;
  rOut: number;
  theta: number;
  circ: number;
  neckCirc: number;
  zipOpening: number;
  hinge: number;
}

export interface Placed { code: string; x: number; y: number; w: number; h: number; turned: boolean }
export interface FabricPlan { rows: { y: number; h: number; parts: Placed[] }[]; length: number; yieldPct: number }
export interface HardwareRow { item: string; spec: string; qty: number; note: string }
export interface Estimate { label: string; value: string; formula: string }

export interface Design {
  id: string;
  params: Params;
  issues: Issue[];
  ok: boolean;
  geo: Geometry;
  one: OneCut;
  pieces: Piece[];
  fabric: FabricPlan;
  hardware: HardwareRow[];
  estimates: Estimate[];
  unmeasured: string[];
}
