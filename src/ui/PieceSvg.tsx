import type { Design, LineStyle, Piece, PLine, PText } from '../engine';
import { r1 } from '../engine';

const STYLE: Record<LineStyle, { w: number; dash?: string }> = {
  cut: { w: 0.5 },
  stitch: { w: 0.25, dash: '3 2' },
  fold: { w: 0.6, dash: '8 2 1 2' },
  mark: { w: 0.3 },
  zip: { w: 0.7, dash: '1.2 1.2' },
};

/** Pattern lines in millimetres, y up. `scale` thickens lines and text for small previews. */
export function PatternLines({ lines, texts, scale = 1 }: { lines: PLine[]; texts: PText[]; scale?: number }) {
  return (
    <g fill="none" stroke="#000">
      {lines.map((l, i) => (
        <polyline key={i} points={l.pts.map(([x, y]) => `${x.toFixed(2)},${(-y).toFixed(2)}`).join(' ')} strokeWidth={STYLE[l.style].w * scale} strokeDasharray={STYLE[l.style].dash?.split(' ').map((v) => Number(v) * scale).join(' ')} />
      ))}
      {texts.map((t, i) => (
        <text key={'t' + i} transform={`translate(${t.x.toFixed(2)} ${(-t.y).toFixed(2)}) rotate(${-t.angle})`} fontSize={t.size * Math.max(1, scale * 0.8)} fill="#000" stroke="none">
          {t.s}
        </text>
      ))}
    </g>
  );
}

export function PiecePreview({ piece, height = 260 }: { piece: Piece; height?: number }) {
  const pts = piece.lines.flatMap((l) => l.pts);
  const x0 = Math.min(...pts.map((p) => p[0])) - 12;
  const x1 = Math.max(...pts.map((p) => p[0])) + 12;
  const y0 = Math.min(...pts.map((p) => p[1])) - 12;
  const y1 = Math.max(...pts.map((p) => p[1])) + 12;
  const scale = Math.max(0.6, (x1 - x0) / 300, (y1 - y0) / height);
  return (
    <svg viewBox={`${x0} ${-y1} ${x1 - x0} ${y1 - y0}`} style={{ display: 'block', width: '100%', maxHeight: height }} role="img" aria-label={`${piece.code} ${piece.name}`}>
      <PatternLines lines={piece.lines} texts={piece.texts} scale={scale} />
    </svg>
  );
}

export function FabricSvg({ d, maxHeight }: { d: Design; maxHeight?: string }) {
  const W = d.params.fabricWidth;
  const L = d.fabric.length;
  const k = W / 700;
  return (
    <svg viewBox={`${-2} ${-22 * k} ${W + 4} ${L + 24 * k}`} style={{ display: 'block', width: '100%', maxHeight: maxHeight ?? 'none' }} role="img" aria-label="Fabric layout">
      <rect x={0} y={0} width={W} height={L} fill="none" stroke="#000" strokeWidth={k} />
      <text x={W / 2} y={-7 * k} fontSize={12 * k} textAnchor="middle">
        {W} wide × {L} long
      </text>
      {d.fabric.rows.flatMap((r) =>
        r.parts.map((q, i) => (
          <g key={`${r.y}-${i}`}>
            <rect x={q.x} y={q.y} width={q.w} height={q.h} fill="#efefef" stroke="#000" strokeWidth={0.6 * k} />
            <text x={q.x + q.w / 2} y={q.y + q.h / 2} fontSize={12 * k} textAnchor="middle" dominantBaseline="central" transform={q.w < 80 * k ? `rotate(-90 ${q.x + q.w / 2} ${q.y + q.h / 2})` : undefined}>
              {q.code} {r1(q.turned ? q.h : q.w)} × {r1(q.turned ? q.w : q.h)}
            </text>
          </g>
        )),
      )}
    </svg>
  );
}
