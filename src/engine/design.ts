import { DEFAULT_PARAMS, PLACEHOLDERS } from './params';
import { geometry, oneCut, pieces, r1 } from './pieces';
import type { Design, Estimate, FabricPlan, Geometry, HardwareRow, Issue, Params, Piece, Placed } from './types';

export const RULES = ['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08', 'R09', 'R10'] as const;
const GAP = 10;

export function validate(p: Params, g: Geometry, unmeasured: string[]): Issue[] {
  const pc = p.build === 'pieces';
  const out: Issue[] = [];
  const add = (rule: string, level: Issue['level'], message: string, fields: string[], label?: string, patch?: Partial<Params>) => out.push({ rule, level, message, fields, fix: label && patch ? { label, patch } : undefined });
  if (pc && p.dia < p.neckDia + 40) add('R01', 'error', 'The body must be at least 40 wider than the neck.', ['dia', 'neckDia'], `Set body to ${p.neckDia + 40}`, { dia: p.neckDia + 40 });
  if (pc && g.body < 100) {
    const len = p.neckLen + p.shoulderLen + 100;
    add('R02', 'error', `Only ${r1(g.body)} of body is left after the neck and shoulder.`, ['length', 'neckLen', 'shoulderLen'], `Set length to ${len}`, { length: len });
  }
  if (pc && p.neckDia < p.outletMax + 6) {
    const v = Math.ceil(p.outletMax + 6);
    add('R03', 'error', `The neck (${p.neckDia}) will not slip over a ${p.outletMax} outlet.`, ['neckDia', 'outletMax'], `Set neck to ${v}`, { neckDia: v });
  }
  if (pc && p.neckDia > p.outletMin + 40) {
    const v = Math.ceil(p.outletMax + 12);
    add('R04', 'warning', `The neck gathers ${r1(Math.PI * (p.neckDia - p.outletMin))} of spare fabric on a ${p.outletMin} outlet.`, ['neckDia', 'outletMin'], `Set neck to ${v}`, { neckDia: v });
  }
  if (pc && p.window) {
    const max = Math.floor(g.body - p.winStart - 20);
    if (p.winLen > max) add('R05', 'error', 'The window runs into the end seam.', ['winLen', 'winStart', 'length'], max >= 50 ? `Set window to ${max}` : 'Remove the window', max >= 50 ? { winLen: max } : { window: false });
    if (p.winStart < p.seam + 10) add('R06', 'error', 'The window facing runs into the shoulder seam.', ['winStart', 'seam'], `Start at ${p.seam + 10}`, { winStart: p.seam + 10 });
  }
  const wide = !pc ? [] : pieces(p, g).filter((q) => Math.min(q.w, q.h) > p.fabricWidth && q.material === 'fabric');
  if (wide.length) {
    const need = Math.ceil(Math.max(...wide.map((q) => Math.min(q.w, q.h))) / 10) * 10;
    add('R07', 'error', `Piece ${wide.map((q) => q.code).join(', ')} is wider than the ${p.fabricWidth} fabric.`, ['fabricWidth', 'dia'], `Use ${need} wide fabric`, { fabricWidth: need });
  }
  if (unmeasured.length) add('R08', 'warning', `NOT MEASURED: ${unmeasured.join(', ')}.`, PLACEHOLDERS.filter(([, l]) => unmeasured.includes(l)).map(([k]) => k));
  const slope = (Math.atan2(g.R - g.r, p.shoulderLen) * 180) / Math.PI;
  if (pc && slope > 60) {
    const v = Math.ceil((g.R - g.r) / Math.tan(Math.PI / 3));
    add('R09', 'warning', `The shoulder is steep (${r1(slope)}° off the centre line) and dust may not slide past it.`, ['shoulderLen', 'dia'], `Set shoulder to ${v}`, { shoulderLen: v });
  }
  if (pc && p.casing < p.cordDia + 8) add('R10', 'error', 'The casing is too narrow for the cord.', ['casing', 'cordDia'], `Set casing to ${Math.ceil(p.cordDia + 8)}`, { casing: Math.ceil(p.cordDia + 8) });
  return out;
}

/** Shelf layout on one layer of fabric: tallest first, left to right. */
export function fabricPlan(p: Params, list: Piece[]): FabricPlan {
  const items = list
    .filter((q) => q.material === 'fabric')
    .flatMap((q) => Array.from({ length: q.qty }, () => ({ code: q.code, w: q.w, h: q.h })))
    .map((q) => {
      const turned = q.w > p.fabricWidth;
      return { code: q.code, turned, w: turned ? q.h : q.w, h: turned ? q.w : q.h };
    })
    .sort((a, b) => b.h - a.h);
  const rows: FabricPlan['rows'] = [];
  for (const it of items) {
    let row = rows.find((r) => r.parts.reduce((s, q) => s + q.w + GAP, 0) + it.w <= p.fabricWidth);
    if (!row) {
      const y = rows.length ? rows[rows.length - 1].y + rows[rows.length - 1].h + GAP : 0;
      row = { y, h: it.h, parts: [] };
      rows.push(row);
    }
    const x = row.parts.reduce((s, q) => s + q.w + GAP, 0);
    row.parts.push({ ...it, x, y: row.y } as Placed);
  }
  const last = rows[rows.length - 1];
  const length = !last ? 0 : p.build === 'one' ? Math.ceil(last.y + last.h) : Math.ceil((last.y + last.h) / 50) * 50;
  const used = items.reduce((s, q) => s + q.w * q.h, 0);
  return { rows, length, yieldPct: Math.round((used / (p.fabricWidth * length)) * 100) };
}

function hardware(p: Params, g: Geometry, fabricLength: number): HardwareRow[] {
  const zipBuy = Math.ceil((g.zipOpening + 60) / 50) * 50;
  const list: HardwareRow[] = [
    { item: 'Filter fabric', spec: `${p.fabricWidth} wide × ${fabricLength}`, qty: 1, note: 'Polyester needle felt or dust-bag cloth' },
    { item: 'Zip', spec: `#5 nylon coil, at least ${zipBuy}, one slider`, qty: 1, note: `${r1(g.zipOpening)} opening` },
    { item: 'Drawcord', spec: `ø${p.cordDia} × ${Math.ceil((g.neckCirc + 300) / 50) * 50}`, qty: 1, note: 'Neck' },
    { item: 'Cord lock', spec: `for ø${p.cordDia}`, qty: 1, note: 'Optional. A hose clamp also works' },
    { item: 'Thread', spec: 'Polyester', qty: 1, note: 'All seams' },
    { item: 'Interfacing', spec: '30 × 60 scrap', qty: 1, note: 'Behind the buttonholes' },
  ];
  if (p.window) list.splice(3, 0, { item: 'Clear vinyl', spec: `${p.winWid + 30} × ${p.winLen + 30}, 0.3–0.5 thick`, qty: 1, note: 'Window' });
  if (p.build === 'one')
    return [
      { item: 'Filter fabric', spec: `${p.fabricWidth} wide × ${fabricLength}`, qty: 1, note: 'From your roll' },
      { item: 'Hose clamp', spec: `to fit ${p.outletMax} plus the bunched fabric`, qty: 1, note: 'Holds the bag on' },
      { item: 'Thread', spec: 'Polyester', qty: 1, note: 'All seams' },
    ];
  return list;
}

function estimates(p: Params, g: Geometry, fabric: FabricPlan): Estimate[] {
  const L = 1e-6;
  if (p.build === 'one') {
    const o = oneCut(p, g);
    return [
      { label: 'Fabric off the roll', value: `${o.w} × ${o.h} mm`, formula: 'π × diameter + two seam allowances, by the roll width' },
      { label: 'Body across when full', value: `${p.dia} mm`, formula: 'stitched circumference / π' },
      { label: 'Finished length', value: 'not measured', formula: 'the sewn end and the gathered end take up part of the fabric width' },
    ];
  }
  const vBody = Math.PI * g.R * g.R * g.body * L;
  const vCone = ((Math.PI * p.shoulderLen) / 3) * (g.R * g.R + g.R * g.r + g.r * g.r) * L;
  const vNeck = Math.PI * g.r * g.r * p.neckLen * L;
  const win = p.window ? p.winLen * p.winWid : 0;
  const area = (g.circ * g.body + Math.PI * (g.R + g.r) * g.slant + g.neckCirc * p.neckLen + Math.PI * g.R * g.R - win) * L;
  return [
    { label: 'Volume when full', value: `${r1(vBody + vCone + vNeck)} litres`, formula: `body πR²L ${r1(vBody)} + shoulder πh(R² + Rr + r²)/3 ${r1(vCone)} + neck πr²l ${r1(vNeck)}` },
    { label: 'Filtering area', value: `${(area).toFixed(2)} m²`, formula: 'body πDL + shoulder π(R + r)s + neck πdl + end πR² − window' },
    { label: 'Fabric to buy', value: `${p.fabricWidth} × ${fabric.length} mm`, formula: `layout length rounded up to 50, ${fabric.yieldPct}% used` },
    { label: 'Shoulder slope', value: `${r1((Math.atan2(g.R - g.r, p.shoulderLen) * 180) / Math.PI)}° off centre line`, formula: 'atan((R − r) / shoulder length)' },
    { label: 'Shoulder stitch length', value: `${r1(g.slant)} mm`, formula: '√(shoulder length² + (R − r)²)' },
  ];
}

function hashId(p: Params): string {
  const s = JSON.stringify(Object.keys(DEFAULT_PARAMS).map((k) => p[k as keyof Params]));
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return 'DB-' + (h >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(-6);
}

export function computeDesign(params: Params): Design {
  const p = { ...DEFAULT_PARAMS, ...params };
  const geo = geometry(p);
  const unmeasured = PLACEHOLDERS.filter(([k]) => p.build === 'pieces' && p[k] === DEFAULT_PARAMS[k] && ((p.build === 'pieces' && p.window) || !k.startsWith('win'))).map(([, l]) => l);
  const issues = validate(p, geo, unmeasured);
  const ok = !issues.some((i) => i.level === 'error');
  const list = pieces(p, geo);
  const fabric = fabricPlan(p, list);
  return { id: hashId(p), params: p, issues, ok, geo, one: oneCut(p, geo), pieces: list, fabric, hardware: hardware(p, geo, fabric.length), estimates: estimates(p, geo, fabric), unmeasured };
}
