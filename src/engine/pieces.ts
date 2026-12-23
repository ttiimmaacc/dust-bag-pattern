import type { Geometry, LineStyle, OneCut, Params, Piece, PLine, Pt, PText } from './types';

export const r1 = (v: number) => Math.round(v * 10) / 10;

export function geometry(p: Params): Geometry {
  const R = p.dia / 2;
  const r = p.neckDia / 2;
  const body = p.length - p.neckLen - p.shoulderLen;
  const slant = Math.hypot(p.shoulderLen, R - r);
  const rIn = (slant * r) / (R - r);
  const rOut = rIn + slant;
  const circ = Math.PI * p.dia;
  const zipOpening = p.zip === 'edge' ? (circ * p.zipArc) / 360 : p.dia;
  return { R, r, body, slant, rIn, rOut, theta: circ / rOut, circ, neckCirc: Math.PI * p.neckDia, zipOpening, hinge: p.zip === 'edge' ? circ - zipOpening : 0 };
}

const builder = () => {
  const lines: PLine[] = [];
  const texts: PText[] = [];
  return {
    lines,
    texts,
    line: (pts: Pt[], style: LineStyle = 'cut') => lines.push({ pts, style }),
    text: (x: number, y: number, s: string, size = 4, angle = 0) => texts.push({ x, y, s, size, angle }),
  };
};
export const rectPts = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const tick = (b: ReturnType<typeof builder>, x: number, y: number, dx: number, dy: number, label: string) => {
  b.line([[x, y], [x + dx * 8, y + dy * 8]], 'mark');
  b.text(x + dx * 14 - 4, y + dy * 14 - 1, label, 3.5);
};
/** Points on a circle, angle measured clockwise from straight up. */
const arc = (radius: number, a0: number, a1: number, steps = 90): Pt[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / steps;
    return [radius * Math.sin(a), radius * Math.cos(a)];
  });
const extent = (lines: PLine[]) => {
  const pts = lines.flatMap((l) => l.pts);
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};
/** Zip stitch line, measured in from the cut edge. */
export const zipInset = (p: Params) => p.seam + p.zipGap / 2;

function body(p: Params, g: Geometry): Piece {
  const b = builder();
  const sa = p.seam;
  const w = g.circ / 2;
  const h = g.body + 2 * sa;
  b.line(rectPts(0, 0, w + sa, h));
  b.line([[0, 0], [0, h]], 'fold');
  b.line([[0, sa], [w, sa]], 'stitch');
  b.line([[w, 0], [w, h]], 'stitch');
  if (p.zip === 'edge') {
    const end = g.zipOpening / 2;
    b.line([[0, h - zipInset(p)], [end, h - zipInset(p)]], 'zip');
    b.line([[end, h - sa], [w, h - sa]], 'stitch');
    tick(b, end, h, 0, -1, `zip end, ${r1(end)} from fold`);
    b.text(20, h - zipInset(p) - 7, `zip stitch line, ${zipInset(p)} from edge`);
  } else b.line([[0, h - sa], [w, h - sa]], 'stitch');
  tick(b, w / 2, 0, 0, 1, '1/4');
  tick(b, w / 2, h, 0, -1, '1/4');
  if (p.window) {
    const y0 = sa + p.winStart;
    const y1 = y0 + p.winLen;
    const hw = p.winWid / 2;
    const c = Math.min(8, hw);
    const corner = (cx: number, cy: number, a0: number): Pt[] => Array.from({ length: 7 }, (_, i) => [cx + c * Math.cos(a0 + (i * Math.PI) / 12), cy + c * Math.sin(a0 + (i * Math.PI) / 12)]);
    b.line([[0, y0], ...corner(hw - c, y0 + c, -Math.PI / 2), ...corner(hw - c, y1 - c, 0), [0, y1]], 'mark');
    b.text(hw + 8, y0 + 20, 'window opening: cut after the facing is sewn', 4, 90);
  }
  b.text(9, h / 2 - 40, 'PLACE ON FOLD (window side)', 5, 90);
  b.text(w - 6, h / 2 - 40, 'BODY SEAM (underside)', 4, 90);
  b.text(w / 2 - 40, h / 2 + 16, 'A  BODY', 14);
  b.text(w / 2 - 40, h / 2, `Cut 1 on fold. Half ${r1(w + sa)} × ${r1(h)}`, 6);
  b.text(w / 2 - 40, h - 45, 'TOP: end with zip', 5);
  b.text(w / 2 - 40, 30, 'BOTTOM: to shoulder (B)', 5);
  return { code: 'A', name: 'Body', qty: 1, onFold: true, material: 'fabric', template: true, lines: b.lines, texts: b.texts, w: 2 * (w + sa), h, note: 'Window side on the fold' };
}

function shoulder(p: Params, g: Geometry): Piece {
  const b = builder();
  const sa = p.seam;
  const half = g.theta / 2;
  const ri = Math.max(1, g.rIn - sa);
  const ro = g.rOut + sa;
  const ai = half + Math.asin(Math.min(1, sa / ri));
  const ao = half + Math.asin(sa / ro);
  const inner = arc(ri, 0, ai);
  const outer = arc(ro, 0, ao);
  b.line([...inner, ...[...outer].reverse(), inner[0]]);
  b.line([[0, ri], [0, ro]], 'fold');
  b.line(arc(g.rIn, 0, half), 'stitch');
  b.line(arc(g.rOut, 0, half), 'stitch');
  b.line([arc(g.rIn, half, half, 1)[0], arc(g.rOut, half, half, 1)[0]], 'stitch');
  const a = half / 2;
  const s = Math.sin(a);
  const c = Math.cos(a);
  tick(b, ri * s, ri * c, s, c, '1/4');
  tick(b, ro * s, ro * c, -s, -c, '1/4');
  b.text(7, (g.rIn + g.rOut) / 2 - 25, 'PLACE ON FOLD', 4, 90);
  b.text(12, g.rOut - 12, 'outer curve: to body (A)', 4);
  b.text(10, g.rIn + 5, 'inner curve: to neck (D)', 3.5);
  const m = arc((g.rIn + g.rOut) / 2, Math.min(half / 2, 1), 0, 1)[0];
  b.text(m[0] - 30, m[1], 'B  SHOULDER', 10);
  b.text(m[0] - 30, m[1] - 10, 'Cut 1 on fold', 5);
  const e = extent(b.lines);
  return { code: 'B', name: 'Shoulder', qty: 1, onFold: true, material: 'fabric', template: true, lines: b.lines, texts: b.texts, w: 2 * e.x1, h: e.y1 - e.y0, note: `Stitch radii ${r1(g.rIn)} and ${r1(g.rOut)}, ${r1((g.theta * 180) / Math.PI)}° opened out` };
}

function endPiece(p: Params, g: Geometry): Piece {
  const b = builder();
  const sa = p.seam;
  const rc = g.R + sa;
  if (p.zip === 'edge') {
    const stop = ((p.zipArc / 2) * Math.PI) / 180;
    const zr = g.R - p.zipGap / 2;
    b.line([...arc(rc, 0, Math.PI, 120), [0, rc]]);
    b.line([[0, -rc], [0, rc]], 'fold');
    b.line(arc(zr, 0, stop), 'zip');
    b.line(arc(g.R, stop, Math.PI, 30), 'stitch');
    const s = Math.sin(stop);
    const c = Math.cos(stop);
    tick(b, rc * s, rc * c, -s, -c, 'zip end');
    tick(b, rc, 0, -1, 0, '1/4');
    b.text(8, -40, 'PLACE ON FOLD', 5, 90);
    b.text(20, zr - 12, 'window side: zip', 4);
    b.text(12, -g.R + 12, 'hinge: sewn', 4);
    b.text(30, 14, 'C  END', 14);
    b.text(30, 0, `Cut 1 on fold. ${r1(2 * rc)} across`, 6);
    return { code: 'C', name: 'End', qty: 1, onFold: true, material: 'fabric', template: true, lines: b.lines, texts: b.texts, w: 2 * rc, h: 2 * rc, note: 'Disc' };
  }
  const fold = p.zipGap / 2;
  const cut = fold - p.zipSeam;
  const chord = (radius: number, y: number) => {
    const a = Math.acos(y / radius);
    return arc(radius, -a, a, 120);
  };
  const outer = chord(rc, cut);
  b.line([...outer, outer[0]]);
  b.line(chord(g.R, fold), 'stitch');
  const x = Math.sqrt(rc * rc - fold * fold);
  b.line([[-x, fold], [x, fold]], 'fold');
  tick(b, 0, rc, 0, -1, '1/4');
  b.text(-60, fold + 6, 'ZIP EDGE: press under along this line', 4.5);
  b.text(-30, g.R / 2 + 8, 'C  END HALF', 12);
  b.text(-30, g.R / 2 - 6, 'Cut 2', 6);
  return { code: 'C', name: 'End half', qty: 2, onFold: false, material: 'fabric', template: true, lines: b.lines, texts: b.texts, w: 2 * rc, h: rc - cut, note: 'Zip edge is straight' };
}

function neck(p: Params, g: Geometry): Piece {
  const b = builder();
  const sa = p.seam;
  const w = g.neckCirc / 2;
  const top = sa + p.neckLen;
  const h = top + p.casing + p.under;
  b.line(rectPts(0, 0, w + sa, h));
  b.line([[0, 0], [0, h]], 'fold');
  b.line([[0, sa], [w, sa]], 'stitch');
  b.line([[w, 0], [w, h]], 'stitch');
  b.line([[0, top], [w + sa, top]], 'mark');
  b.line([[0, top + p.casing], [w + sa, top + p.casing]], 'mark');
  b.line([[0, top - p.casing], [w + sa, top - p.casing]], 'stitch');
  const bx = w - 15;
  b.line([[bx, top - 16], [bx, top - 4]], 'cut');
  b.text(bx - 30, top - 11, 'buttonhole', 3.5);
  b.text(20, top + 2, 'casing fold (finished top edge)', 3.5);
  b.text(20, top + p.casing + 2, 'turn under', 3.5);
  b.text(20, top - p.casing + 2, 'casing stitch line', 3.5);
  b.text(7, sa + 6, 'PLACE ON FOLD', 3.5, 90);
  tick(b, w / 2, 0, 0, 1, '1/4');
  b.text(30, 36, 'D  NECK', 10);
  b.text(30, 26, 'Cut 1 on fold', 5);
  return { code: 'D', name: 'Neck', qty: 1, onFold: true, material: 'fabric', template: true, lines: b.lines, texts: b.texts, w: 2 * (w + sa), h, note: 'Casing at the top' };
}

const strip = (code: string, name: string, w: number, h: number, material: Piece['material'], note: string): Piece => ({ code, name, qty: 1, onFold: false, material, template: false, lines: [{ pts: rectPts(0, 0, w, h), style: 'cut' }], texts: [], w, h, note });

export function oneCut(p: Params, g: Geometry): OneCut {
  return { w: Math.round(g.circ + 2 * p.seam), h: p.fabricWidth };
}

function rectangle(p: Params, g: Geometry): Piece {
  const o = oneCut(p, g);
  const b = builder();
  b.line(rectPts(0, 0, o.w, o.h));
  for (const x of [p.seam, o.w - p.seam]) b.line([[x, 0], [x, o.h]], 'stitch');
  for (const y of [p.seam, p.seam + 5]) b.line([[0, y], [o.w, y]], 'stitch');
  b.text(o.w / 2 - 120, o.h / 2, `A  ${o.w} × ${o.h}`, 36);
  b.text(o.w / 2 - 90, 30, 'far end: sew shut', 18);
  b.text(o.w / 2 - 110, o.h - 30, 'open end: clamp on outlet', 18);
  return { code: 'A', name: 'Bag', qty: 1, onFold: false, material: 'fabric', template: false, lines: b.lines, texts: b.texts, w: o.w, h: o.h, note: 'One rectangle, full roll width' };
}

export function pieces(p: Params, g: Geometry): Piece[] {
  if (p.build === 'one') return [rectangle(p, g)];
  const list = [body(p, g), shoulder(p, g), endPiece(p, g), neck(p, g)];
  if (p.window) {
    list.push(strip('E', 'Window', p.winWid + 30, p.winLen + 30, 'vinyl', 'Clear flexible vinyl, 0.3–0.5 thick'));
    list.push(strip('F', 'Window facing', p.winWid + 50, p.winLen + 50, 'fabric', 'Rule it out'));
  }
  if (p.zip === 'across' && p.dustFlap) list.push(strip('G', 'Zip dust flap', 60, p.dia, 'fabric', 'Folds to 30 wide'));
  return list;
}

/* Full-size tiling onto A4. TILE is the printable window on each page, in mm. */
export const TILE = { w: 186, h: 250, overlap: 10 };
export interface Tiling { turned: boolean; nx: number; ny: number; x0: number; y0: number; lines: PLine[]; texts: PText[] }
export function tiling(piece: Piece): Tiling {
  const make = (turned: boolean): Tiling => {
    const rot = ([x, y]: Pt): Pt => (turned ? [-y, x] : [x, y]);
    const lines = piece.lines.map((l) => ({ ...l, pts: l.pts.map(rot) }));
    const texts = piece.texts.map((t) => {
      const [x, y] = rot([t.x, t.y]);
      return { ...t, x, y, angle: t.angle + (turned ? 90 : 0) };
    });
    const e = extent(lines);
    const bw = e.x1 - e.x0 + 6;
    const bh = e.y1 - e.y0 + 6;
    const count = (size: number, tile: number) => Math.max(1, Math.ceil((size - TILE.overlap) / (tile - TILE.overlap)));
    const nx = count(bw, TILE.w);
    const ny = count(bh, TILE.h);
    const span = (k: number, tile: number) => k * (tile - TILE.overlap) + TILE.overlap;
    return { turned, nx, ny, lines, texts, x0: e.x0 - 3 - (span(nx, TILE.w) - bw) / 2, y0: e.y0 - 3 - (span(ny, TILE.h) - bh) / 2 };
  };
  const a = make(false);
  const b = make(true);
  return b.nx * b.ny < a.nx * a.ny ? b : a;
}
/** True when any line of the piece crosses the tile, so blank pages are not printed. */
export function tileUsed(t: Tiling, col: number, row: number): boolean {
  const x = t.x0 + col * (TILE.w - TILE.overlap);
  const y = t.y0 + row * (TILE.h - TILE.overlap);
  return t.lines.some((l) =>
    l.pts.slice(1).some((q, i) => {
      const a = l.pts[i];
      return Array.from({ length: 101 }, (_, k) => k / 100).some((f) => {
        const px = a[0] + (q[0] - a[0]) * f;
        const py = a[1] + (q[1] - a[1]) * f;
        return px >= x && px <= x + TILE.w && py >= y && py <= y + TILE.h;
      });
    }),
  );
}
