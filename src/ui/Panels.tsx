import { useMemo } from 'react';
import type { Design } from '../engine';
import { SAFETY, allDrawings, buildSteps, fitChecks, r1 } from '../engine';
import { DrawingSvg } from './DrawingSvg';
import { FabricSvg, PiecePreview } from './PieceSvg';
import { fmt, useUnits } from './units';

export function DrawingsPanel({ d }: { d: Design }) {
  const units = useUnits();
  const drawings = useMemo(() => allDrawings(d), [d]);
  return (
    <div className="panel drawings-panel">
      {drawings.map((dr, i) => (
        <figure className="drawing-card" key={dr.key} style={i === 0 ? { gridColumn: '1 / -1' } : undefined}>
          <figcaption>
            <strong>{dr.title}</strong>
            <span>{dr.subtitle}</span>
          </figcaption>
          <DrawingSvg drawing={dr} width={i === 0 ? 980 : 480} height={480} fmt={(v) => fmt(v, units)} />
        </figure>
      ))}
      <p className="muted small">All dimensions in {units === 'mm' ? 'millimetres' : 'inches'}.</p>
    </div>
  );
}

export function PatternPanel({ d }: { d: Design }) {
  return (
    <div className="panel drawings-panel">
      <p className="muted">Solid = cut, dashes = stitch, dots = zip stitch line, dash-dot = fold. The full-size pages are at the end of the Build plan tab.</p>
      {d.pieces
        .filter((q) => q.template)
        .map((q) => (
          <figure className="drawing-card" key={q.code}>
            <figcaption>
              <strong>
                {q.code} {q.name}
              </strong>
              <span>{q.note}</span>
            </figcaption>
            <PiecePreview piece={q} height={340} />
          </figure>
        ))}
    </div>
  );
}

export function CutListPanel({ d }: { d: Design }) {
  const units = useUnits();
  return (
    <div className="panel">
      <h2>Cut list</h2>
      <p className="muted">Sizes are each piece opened out flat, seam allowances included.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Piece</th>
              <th className="n">Qty</th>
              <th className="n">Width</th>
              <th className="n">Length</th>
              <th>Material</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {d.pieces.map((q) => (
              <tr key={q.code}>
                <td>{q.code}</td>
                <td>{q.name}</td>
                <td className="n">{q.qty}</td>
                <td className="n">{fmt(q.w, units)}</td>
                <td className="n">{fmt(q.h, units)}</td>
                <td>{q.material === 'vinyl' ? 'Vinyl' : 'Filter fabric'}</td>
                <td>{q.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Materials and hardware</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Spec</th>
              <th className="n">Qty</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {d.hardware.map((h) => (
              <tr key={h.item}>
                <td>{h.item}</td>
                <td>{h.spec}</td>
                <td className="n">{h.qty}</td>
                <td>{h.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FabricPanel({ d }: { d: Design }) {
  return (
    <div className="panel">
      <h2>Fabric layout</h2>
      <p className="muted">
        One layer, pieces opened out flat. {d.fabric.yieldPct}% used. The vinyl window is cut separately.
      </p>
      <div className="board">
        <FabricSvg d={d} />
      </div>
    </div>
  );
}

export function EstimatesPanel({ d }: { d: Design }) {
  return (
    <div className="panel">
      <h2>Estimates</h2>
      <p className="muted">Calculated from the flat sizes. A sewn bag bulges and stretches: these are estimates, not tests.</p>
      <dl className="facts">
        {d.estimates.map((e) => (
          <div key={e.label}>
            <dt>{e.label}</dt>
            <dd>
              {e.value}
              <span className="muted small block">{e.formula}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function InstructionsPanel({ d }: { d: Design }) {
  const sets = useMemo(() => buildSteps(d), [d]);
  return (
    <div className="panel instructions">
      <h2>Check before you cut</h2>
      <ol className="plain">
        {fitChecks(d).map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
      {d.unmeasured.length > 0 && <p className="stale-note">NOT MEASURED: {d.unmeasured.join(', ')}.</p>}
      {sets.map((set) => (
        <section key={set.title}>
          <h2>{set.title}</h2>
          <ol className="steps">
            {set.steps.map((s) => (
              <li key={s.text}>
                {s.text}
                {s.ref && <i className="pill">{s.ref}</i>}
              </li>
            ))}
          </ol>
          <p className="check">
            <i className="pill">Check</i>
            {set.check}
          </p>
        </section>
      ))}
      <h2>Safety</h2>
      <ul className="plain">
        {SAFETY.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <p className="muted small">Circumference {r1(d.geo.circ)} mm on the stitch line.</p>
    </div>
  );
}
