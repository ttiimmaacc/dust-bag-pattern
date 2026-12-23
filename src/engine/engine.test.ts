import { describe, expect, it } from 'vitest';
import { BUILT_IN_PRESETS, DEFAULT_PARAMS, RULES, TILE, computeDesign, tiling } from '.';
import type { Params } from '.';

const of = (patch: Partial<Params> = {}) => computeDesign({ ...DEFAULT_PARAMS, ...patch });
const length = (pts: [number, number][]) => pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0);

describe('approved dimensions', () => {
  const d = of({ build: 'pieces', neckDia: 127 });
  const piece = (c: string) => d.pieces.find((q) => q.code === c)!;
  it('matches the table the owner approved', () => {
    expect(d.geo.body).toBe(441);
    expect(piece('A').w).toBeCloseTo(Math.PI * 360 + 20, 6);
    expect(piece('A').h).toBe(461);
    expect(piece('C').w).toBe(380);
    expect(piece('D').h).toBe(120);
    expect(piece('D').w).toBeCloseTo(Math.PI * 127 + 20, 6);
    expect(d.geo.zipOpening).toBeCloseTo(848.2, 1);
    expect(d.geo.hinge).toBeCloseTo(282.7, 1);
  });
  it('seams that meet are the same length', () => {
    const { geo: g } = d;
    expect(g.theta * g.rOut).toBeCloseTo(g.circ, 6);
    expect(g.theta * g.rIn).toBeCloseTo(g.neckCirc, 6);
    const zipOn = (c: string) => 2 * length(piece(c).lines.find((l) => l.style === 'zip')!.pts);
    expect(zipOn('A')).toBeCloseTo(g.zipOpening, 3);
    // The end's zip line sits half the zip gap inside the corner.
    expect(zipOn('C')).toBeCloseTo(g.zipOpening * ((g.R - 5) / g.R), 0);
  });
});

describe('one cut', () => {
  it('matches the plan for the 62 outlet', () => {
    const d = of();
    expect(d.ok).toBe(true);
    expect(d.one).toEqual({ w: 1151, h: 760 });
    expect(d.fabric.length).toBe(1151);
  });
});

describe('layout and templates', () => {
  for (const { name, params } of BUILT_IN_PRESETS) {
    const d = computeDesign(params);
    it(name, () => {
      expect(d.ok).toBe(true);
      const parts = d.fabric.rows.flatMap((r) => r.parts);
      expect(parts.length).toBe(d.pieces.filter((q) => q.material === 'fabric').reduce((s, q) => s + q.qty, 0));
      for (const a of parts) {
        expect(a.x + a.w).toBeLessThanOrEqual(d.params.fabricWidth);
        expect(a.y + a.h).toBeLessThanOrEqual(d.fabric.length);
        for (const b of parts) if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
      }
      for (const q of d.pieces.filter((x) => x.template)) {
        const t = tiling(q);
        for (const [x, y] of t.lines.flatMap((l) => l.pts)) {
          expect(x).toBeGreaterThanOrEqual(t.x0);
          expect(y).toBeGreaterThanOrEqual(t.y0);
          expect(x).toBeLessThanOrEqual(t.x0 + t.nx * (TILE.w - TILE.overlap) + TILE.overlap);
          expect(y).toBeLessThanOrEqual(t.y0 + t.ny * (TILE.h - TILE.overlap) + TILE.overlap);
        }
      }
    });
  }
});

describe('rules', () => {
  const triggers: Partial<Params>[] = [{ build: 'pieces', dia: 150, neckDia: 127 }, { build: 'pieces', length: 300, shoulderLen: 200 }, { build: 'pieces', neckDia: 65 }, { build: 'pieces', neckDia: 200 }, { build: 'pieces', winLen: 600 }, { build: 'pieces', winStart: 15, seam: 15 }, { build: 'pieces', fabricWidth: 500, dia: 500, length: 1000 }, { build: 'pieces' }, { build: 'pieces', dia: 600 }, { build: 'pieces', cordDia: 10, casing: 10 }];
  it('every rule fires', () => {
    RULES.forEach((rule, i) => expect(of(triggers[i]).issues.map((x) => x.rule), rule).toContain(rule));
  });
  it('every fix clears its own rule', () => {
    for (const t of triggers)
      for (const issue of of(t).issues.filter((i) => i.fix)) {
        expect(of({ ...t, ...issue.fix!.patch }).issues.map((i) => i.rule), `${issue.rule} ${JSON.stringify(t)}`).not.toContain(issue.rule);
      }
  });
  it('NOT MEASURED clears once a value is changed', () => {
    expect(of({ build: 'pieces' }).unmeasured).toContain('Neck length');
    expect(of({ build: 'pieces', neckLen: 81 }).unmeasured).not.toContain('Neck length');
  });
});
