import { rectPts, r1, zipInset } from './pieces';
import type { Design, Drawing, DShape, Params, Pt } from './types';

export const outletText = (p: Params) => (p.outletMin === p.outletMax ? `${p.outletMax}` : `${p.outletMin}–${p.outletMax}`);

const circle = (cx: number, cy: number, rad: number, a0 = 0, a1 = 360): Pt[] =>
  Array.from({ length: 73 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / 72) * Math.PI) / 180;
    return [cx + rad * Math.sin(a), cy + rad * Math.cos(a)];
  });
const shape = (pts: Pt[], style: DShape['style'] = 'solid', closed = true): DShape => ({ pts, style, closed });
const rect = (x0: number, y0: number, x1: number, y1: number, style: DShape['style'] = 'solid') => shape(rectPts(x0, y0, x1, y1), style);

function oneCutDrawings(d: Design): Drawing[] {
  const { params: p, one: o } = d;
  return [
    {
      key: 'flat',
      title: 'Cut and sew',
      subtitle: 'One rectangle. Dashes are the seams. Open end at the top',
      bounds: { x0: 0, y0: 0, x1: o.w, y1: o.h },
      shapes: [rect(0, 0, o.w, o.h), ...[p.seam, o.w - p.seam].map((x) => shape([[x, 0], [x, o.h]], 'dashed', false)), ...[p.seam, p.seam + 5].map((y) => shape([[0, y], [o.w, y]], 'dashed', false))],
      dims: [
        { side: 'bottom', a: 0, b: o.w, level: 1, text: String(o.w) },
        { side: 'left', a: 0, b: o.h, level: 1, text: String(o.h) },
      ],
    },
  ];
}

export function allDrawings(d: Design): Drawing[] {
  if (d.params.build === 'one') return oneCutDrawings(d);
  const { params: p, geo: g } = d;
  const a = p.neckLen;
  const b = a + p.shoulderLen;
  const e = p.length;
  const side: Drawing = {
    key: 'side',
    title: 'Side view and seam map',
    subtitle: 'Window side facing you. S1 body seam is on the far side',
    bounds: { x0: 0, y0: -g.R, x1: e, y1: g.R },
    shapes: [
      shape([[0, g.r], [a, g.r], [b, g.R], [e, g.R], [e, -g.R], [b, -g.R], [a, -g.r], [0, -g.r]]),
      shape([[a, -g.r], [a, g.r]], 'thin', false),
      shape([[b, -g.R], [b, g.R]], 'thin', false),
      shape([[p.casing, -g.r], [p.casing, g.r]], 'dashed', false),
      ...(p.window ? [rect(b + p.winStart, -p.winWid / 2, b + p.winStart + p.winLen, p.winWid / 2)] : []),
    ],
    dims: [
      { side: 'top', a: 0, b: a, level: 1 },
      { side: 'top', a, b, level: 1 },
      { side: 'top', a: b, b: e, level: 1 },
      { side: 'bottom', a: 0, b: e, level: p.window ? 2 : 1 },
      ...(p.window ? [{ side: 'bottom' as const, a: b, b: b + p.winStart, level: 1 }, { side: 'bottom' as const, a: b + p.winStart, b: b + p.winStart + p.winLen, level: 1 }] : []),
      { side: 'left', a: -g.r, b: g.r, level: 1 },
      { side: 'right', a: -g.R, b: g.R, level: 1, text: `ø${p.dia}` },
    ],
    labels: [
      { x: a, y: g.r + (g.R - g.r) * 0.45, text: 'S4' },
      { x: b, y: -g.R * 0.6, text: 'S5' },
      { x: e - 14, y: -g.R * 0.6, text: 'S6' },
      { x: (b + e) / 2, y: -g.R * 0.6, text: 'A' },
      { x: (a + b) / 2, y: 0, text: 'B' },
      { x: a / 2, y: 0, text: 'D' },
    ],
  };
  const half = p.zipArc / 2;
  const endView: Drawing = {
    key: 'end',
    title: 'End view',
    subtitle: p.zip === 'edge' ? `Zip ${r1(g.zipOpening)} around the edge, hinge ${r1(g.hinge)} at the body seam` : 'Zip across, ends at the two sides',
    bounds: { x0: -g.R, y0: -g.R, x1: g.R, y1: g.R },
    shapes: [
      shape(circle(0, 0, g.R)),
      ...(p.zip === 'edge'
        ? [shape(circle(0, 0, g.R - p.zipGap / 2, -half, half), 'thin', false), shape(circle(0, 0, g.R - p.zipGap / 2 - 6, -half, half), 'dashed', false)]
        : [rect(-g.R, -p.zipGap / 2, g.R, p.zipGap / 2, 'cut')]),
    ],
    dims: [{ side: 'bottom', a: -g.R, b: g.R, level: 1, text: `ø${p.dia}` }],
    labels: [{ x: 0, y: g.R * 0.65, text: 'window side' }, { x: 0, y: -g.R * 0.65, text: p.zip === 'edge' ? 'hinge' : 'body seam' }],
  };
  const casing: Drawing = {
    key: 'casing',
    title: 'Neck casing',
    subtitle: 'Opened flat before folding',
    bounds: { x0: 0, y0: 0, x1: 120, y1: p.neckLen + p.casing + p.under + p.seam },
    shapes: [
      rect(0, 0, 120, p.neckLen + p.casing + p.under + p.seam),
      ...[p.seam, p.seam + p.neckLen - p.casing].map((y) => shape([[0, y], [120, y]], 'dashed', false)),
      ...[p.seam + p.neckLen, p.seam + p.neckLen + p.casing].map((y) => shape([[0, y], [120, y]], 'thin', false)),
    ],
    dims: [
      { side: 'left', a: 0, b: p.seam, level: 1 },
      { side: 'left', a: p.seam, b: p.seam + p.neckLen, level: 1 },
      { side: 'left', a: p.seam + p.neckLen, b: p.seam + p.neckLen + p.casing, level: 1 },
      { side: 'left', a: p.seam + p.neckLen + p.casing, b: p.seam + p.neckLen + p.casing + p.under, level: 1 },
      { side: 'right', a: p.seam + p.neckLen - p.casing, b: p.seam + p.neckLen, level: 1 },
    ],
    labels: [{ x: 60, y: p.seam + p.neckLen, text: 'fold' }],
  };
  const inset = p.zip === 'edge' ? zipInset(p) : p.zipSeam;
  const zip: Drawing = {
    key: 'zip',
    title: 'Zip edges',
    subtitle: `Fold each edge ${inset} in from the cut edge, ${p.zipGap} of zip showing`,
    bounds: { x0: 0, y0: 0, x1: 2 * 40 + p.zipGap, y1: 20 },
    shapes: [rect(0, 8, 40, 11, 'cut'), rect(40 + p.zipGap, 8, 80 + p.zipGap, 11, 'cut'), rect(40 - inset, 5, 40, 8), rect(40 + p.zipGap, 5, 40 + p.zipGap + inset, 8), rect(40 - 14, 3, 40 + p.zipGap + 14, 5, 'thin'), rect(40 + 1, 5, 40 + p.zipGap - 1, 9, 'cut')],
    dims: [
      { side: 'top', a: 40, b: 40 + p.zipGap, level: 1 },
      { side: 'bottom', a: 40 - inset, b: 40, level: 1 },
    ],
  };
  return [side, endView, casing, zip];
}

export interface Step { text: string; ref?: string }
export interface StepSet { title: string; steps: Step[]; check: string }

export function buildSteps(d: Design): StepSet[] {
  const { params: p, geo: g } = d;
  const s = (text: string, ref?: string): Step => ({ text, ref });
  if (p.build === 'one') {
    const o = d.one;
    return [
      {
        title: 'Make the bag',
        steps: [
          s(`Cut ${o.w} off the roll, full ${o.h} width.`, 'A'),
          s(`Fold so the two ${o.h} edges meet. Sew that side ${p.seam} in, then again 3 outside it.`),
          s(`Flatten the tube with that seam in the middle of one face. Sew one end shut ${p.seam} in, then again 5 further in.`),
          s('Turn right side out.'),
          s(`Bunch the open end evenly around your ${outletText(p)} outlet and tighten the hose clamp over it. To empty, loosen the clamp and tip it out.`),
        ],
        check: 'Run the machine for a minute and look for dust at the seams and the clamp.',
      },
    ];
  }
  const second = `Sew a second row in the allowance, 3 from the first, to stop dust leaking.`;
  const sets: StepSet[] = [
    {
      title: 'Cut out',
      steps: [
        s('Tape the template pages together. Check the 100 square first.'),
        s(`Cut ${d.pieces.filter((q) => q.material === 'fabric').map((q) => q.code + (q.qty > 1 ? ` ×${q.qty}` : '')).join(', ')} to the fabric layout.`, 'A–D'),
        s('Transfer every 1/4 mark, zip end mark and stitch line with chalk.'),
        s('Zigzag or overlock edges if the fabric frays.'),
      ],
      check: `Body opened out is ${r1(g.circ + 2 * p.seam)} × ${r1(g.body + 2 * p.seam)}.`,
    },
  ];
  if (p.window)
    sets.push({
      title: 'Window',
      steps: [
        s(`Lay F on the right side of A, centred on the window marking. Stitch round the ${p.winLen} × ${p.winWid} opening line.`, 'A + F'),
        s('Cut out the middle leaving 6 and snip the corners. Turn F to the inside and press with a cool iron.'),
        s('Slip E between A and F. Topstitch twice, 3 and 10 from the opening. Use clips, never pins or an iron, on the vinyl.', 'E'),
      ],
      check: `Opening ${p.winLen} × ${p.winWid}, starting ${p.winStart} from the shoulder stitch line.`,
    });
  sets.push({
    title: 'Neck',
    steps: [
      s('Back the two buttonhole positions with interfacing and sew 12 long buttonholes.', 'D'),
      s('Join the short side seam (S3).', 'S3'),
      s(`Press the top ${p.under} under, fold down again on the casing fold to the inside, and stitch close to the lower edge (${p.casing} casing).`),
    ],
    check: `Neck is ${r1(g.neckCirc)} round.`,
  });
  sets.push({
    title: 'Body and shoulder',
    steps: [
      s('Join the shoulder side seam (S2), then neck to shoulder right sides together, matching seams and 1/4 marks.', 'S2, S4'),
      s(`Join the body side seam (S1). ${second}`, 'S1'),
      s(`Sew shoulder to body, seams and 1/4 marks matched. Clip, ease and sew. ${second}`, 'S5'),
    ],
    check: `Shoulder outer edge and body are both ${r1(g.circ)} round on the stitch line.`,
  });
  if (p.zip === 'edge')
    sets.push({
      title: 'End, zip around the edge',
      steps: [
        s(`Mark the zip ends: ${r1(g.zipOpening / 2)} each way from the window side fold, on both A and C.`),
        s(`Zip face down on the right side of A, teeth towards the body. Stitch on the zip line, ${zipInset(p)} from the cut edge and ${p.zipGap / 2} from the middle of the teeth, mark to mark. Leave the tails loose.`, 'A + zip'),
        s(`Clip the free tape every 20 so it curves. Stitch it to C on the zip line, ${zipInset(p)} from the cut edge, matching both end marks. Snip C’s allowance every 25.`, 'C + zip'),
        s('Put the slider on and move it to the middle. Bar-tack across both zip ends.'),
        s(`OPEN THE ZIP AT LEAST HALFWAY. Sew the ${r1(g.hinge)} hinge, C to A, right sides together on the ${p.seam} line, catching the zip tails. Run the stitching smoothly into the zip line over 20. ${second}`, 'S6'),
        s('Turn right side out through the zip. Topstitch both zip edges 3 from the fold, catching the allowance.'),
      ],
      check: `Zip opens ${r1(g.zipOpening)}; the hinge is ${r1(g.hinge)} and centred on the body seam.`,
    });
  else
    sets.push({
      title: 'End, zip across',
      steps: [
        s(`Press under ${p.zipSeam} on the straight edge of each C.`, 'C ×2'),
        s(`Lay the folds on the zip with ${p.zipGap} between them. Topstitch each side 3 from the fold, then again 8 from the fold.`),
        ...(p.dustFlap ? [s('Fold G to 30 wide and catch it under one side, inside, to cover the teeth.', 'G')] : []),
        s('Slider to the middle. Bar-tack both ends just inside the seam line, then trim the tape to the curve.'),
        s(`OPEN THE ZIP AT LEAST HALFWAY. Sew the end into A, right sides together, zip ends at the two sides (the 1/4 marks of C go to the window fold and body seam). ${second}`, 'S6'),
        s('Turn right side out through the zip.'),
      ],
      check: `The end measures ${p.dia + 2 * p.seam} across before it goes in.`,
    });
  sets.push({
    title: 'Finish',
    steps: [s('Thread the cord in one buttonhole, round the casing and out of the other. Knot the ends.'), s(`Fit over the ${outletText(p)} outlet, pull tight and tie, or use a cord lock or hose clamp.`)],
    check: 'Run the machine for a minute and look for dust at every seam.',
  });
  return sets;
}

export const fitChecks = (d: Design): string[] => d.params.build === 'one' ? [
  `Your outlet measures ${outletText(d.params)}.`,
  `Your fabric measures ${d.params.fabricWidth} wide.`,
  `Room for a bag ${d.params.dia} across when full.`,
] : [
  `Outside diameter of your machine outlet. It should be ${outletText(d.params)}; the neck is ${d.params.neckDia}.`,
  `Room where the bag will sit: ${d.params.length} long and ${d.params.dia} across when full.`,
  'Print the template map page at 100% and measure its 100 square.',
];

export const safety = (d: Design) => [
  'This bag filters coarse chips and dust. It is not a fine-dust or HEPA filter: wear a respirator.',
  'Switch the machine off and unplug it before you empty or refit the bag.',
  'Do not collect metal, sparks, hot ash or oily rags. Wood dust can burn.',
  d.params.build === 'one' ? 'Keep the clamp tight while the machine runs.' : 'Keep the zip fully closed and the cord tight while the machine runs.',
];

export const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(',')).join('\n') + '\n';
export const cutListCsv = (d: Design) => toCsv([['Code', 'Piece', 'Qty', 'Width mm', 'Length mm', 'Material', 'Note'], ...d.pieces.map((q) => [q.code, q.name, q.qty, r1(q.w), r1(q.h), q.material, q.note])]);
export const hardwareCsv = (d: Design) => toCsv([['Item', 'Spec', 'Qty', 'Note'], ...d.hardware.map((h) => [h.item, h.spec, h.qty, h.note])]);
export const stockCsv = (d: Design) => toCsv([['Row', 'Piece', 'Across mm', 'Along mm', 'Width', 'Length'], ...d.fabric.rows.flatMap((r, i) => r.parts.map((q) => [i + 1, q.code, r1(q.x), r1(q.y), r1(q.w), r1(q.h)]))]);
export const estimateCsv = (d: Design) => toCsv([['Estimate', 'Value', 'Formula'], ...d.estimates.map((e) => [e.label, e.value, e.formula])]);
