import { useMemo } from 'react';
import type { ReactNode } from 'react';
import type { Design, Drawing, Piece, Step } from '../engine';
import { safety, TILE, allDrawings, buildSteps, fitChecks, outletText, r1, tileUsed, tiling } from '../engine';
import { DrawingSvg } from './DrawingSvg';
import { FabricSvg, PatternLines, PiecePreview } from './PieceSvg';
import './plan.css';

interface Sheet {
  section: string;
  body: ReactNode;
}

const Meta = ({ items, cls = 'meta' }: { items: [string, string][]; cls?: string }) => (
  <div className={cls}>
    {items.map(([k, v]) => (
      <div key={k}>
        <div className="label">{k}</div>
        <div className="value">{v}</div>
      </div>
    ))}
  </div>
);

const Panel = ({ n, dr, maxHeight, width = 700 }: { n: number; dr: Drawing; maxHeight: string; width?: number }) => (
  <div className="dpanel">
    <div className="phead">
      {n} {dr.title}
    </div>
    <div className="psub">{dr.subtitle}</div>
    <DrawingSvg drawing={dr} width={width} height={520} maxHeight={maxHeight} />
  </div>
);

/** One A4 window of a piece at true size: the SVG is as wide in mm as its viewBox. */
function Tile({ piece, col, row }: { piece: Piece; col: number; row: number }) {
  const t = tiling(piece);
  const x = t.x0 + col * (TILE.w - TILE.overlap);
  const y = t.y0 + row * (TILE.h - TILE.overlap);
  const top = -(y + TILE.h);
  return (
    <svg className="tile" width={`${TILE.w}mm`} height={`${TILE.h}mm`} viewBox={`${x} ${top} ${TILE.w} ${TILE.h}`}>
      {col > 0 && <rect x={x} y={top} width={TILE.overlap} height={TILE.h} fill="#efefef" />}
      {row < t.ny - 1 && <rect x={x} y={top} width={TILE.w} height={TILE.overlap} fill="#efefef" />}
      <PatternLines lines={t.lines} texts={t.texts} />
      <rect x={x} y={top} width={TILE.w} height={TILE.h} fill="none" stroke="#949494" strokeWidth={0.3} strokeDasharray="1 2" />
    </svg>
  );
}

export function Plan({ d }: { d: Design }) {
  const drawings = useMemo(() => allDrawings(d), [d]);
  const [side, end, casing, zip] = drawings;
  const one = d.params.build === 'one';
  const sets = useMemo(() => buildSteps(d), [d]);
  const p = d.params;
  const g = d.geo;
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const zipName = p.zip === 'edge' ? 'Around the edge' : 'Across the end';
  const style = one ? 'one cut' : `zip ${zipName.toLowerCase()}`;
  const nm = d.unmeasured.length ? <p className="note">NOT MEASURED: {d.unmeasured.join(', ')}. These came from the reference photo or were assumed.</p> : null;

  // Step pages: about 11 rows fit, counting each set's heading and check as two.
  const stepPages: { title: string; steps: Step[]; check: string; start: number }[][] = [];
  let room = 0;
  let start = 1;
  for (const set of sets) {
    const rows = set.steps.reduce((s, x) => s + Math.ceil(x.text.length / 85), 0) + 4;
    if (!stepPages.length || rows > room) {
      stepPages.push([]);
      room = 38;
    }
    stepPages[stepPages.length - 1].push({ ...set, start });
    start += set.steps.length;
    room -= rows;
  }

  const pages: Sheet[] = [
    {
      section: 'Cover',
      body: (
        <>
          <h1 className="cover-title">Dust bag</h1>
          <div className="sub">
            {one ? `${p.dia} diameter, one cut, clamped on a ${outletText(p)} outlet` : `${p.dia} diameter × ${p.length} long, ${style}`}
          </div>
          <Meta items={one ? [['Cut', `${d.one.w} × ${d.one.h}`], ['Diameter', `${p.dia}`], ['Outlet', outletText(p)]] : [['Diameter', `${p.dia}`], ['Length', `${p.length}`], ['Neck', `${p.neckDia}`], ['Zip opening', `${r1(g.zipOpening)}`], ['Window', p.window ? `${p.winLen} × ${p.winWid}` : 'None']]} />
          <div className="cover-drawing">
            <DrawingSvg drawing={side} width={700} height={600} maxHeight="110mm" />
          </div>
          <Meta cls="strip" items={[['Fabric', `${p.fabricWidth} × ${d.fabric.length}`], ['Seam allowance', `${p.seam}`], ['Outlet', outletText(p)], ['Design', d.id]]} />
          <p className="note">All dimensions in millimetres. Seam allowances are included in every piece.</p>
          {nm}
        </>
      ),
    },
    {
      section: 'Drawings',
      body: (
        <>
          <h2 className="title">Drawings</h2>
          {one ? (
            <div className="panels">
              <Panel n={1} dr={drawings[0]} maxHeight="160mm" />
            </div>
          ) : (
            <>
          <div className="panels">
            <Panel n={1} dr={side} maxHeight="80mm" />
          </div>
          <div className="panels two">
            <Panel n={2} dr={end} maxHeight="65mm" width={380} />
            <Panel n={3} dr={casing} maxHeight="65mm" width={300} />
          </div>
          <div className="panels">
            <Panel n={4} dr={zip} maxHeight="25mm" width={400} />
          </div>
            </>
          )}
          {nm}
        </>
      ),
    },
    {
      section: 'Pieces and materials',
      body: (
        <>
          <h2 className="title">Pieces and materials</h2>
          <div className="blk">
            <table className="ptable">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Piece</th>
                  <th className="n">Qty</th>
                  <th className="n">Width</th>
                  <th className="n">Length</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {d.pieces.map((q) => (
                  <tr key={q.code}>
                    <td>{q.code}</td>
                    <td>{q.name}</td>
                    <td className="n">{q.qty}</td>
                    <td className="n">{r1(q.w)}</td>
                    <td className="n">{r1(q.h)}</td>
                    <td className="grey">{q.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sect">Materials</div>
          <div className="blk">
            <table className="ptable">
              <tbody>
                {d.hardware.map((h) => (
                  <tr key={h.item}>
                    <td>{h.item}</td>
                    <td>{h.spec}</td>
                    <td className="grey">{h.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sect">Check before you cut</div>
          <ol className="jignotes safety">
            {fitChecks(d).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
        </>
      ),
    },
    {
      section: 'Fabric layout',
      body: (
        <>
          <h2 className="title">Fabric layout</h2>
          <Meta items={[['Width', `${p.fabricWidth}`], ['Length', `${d.fabric.length}`], ['Used', `${d.fabric.yieldPct}%`]]} />
          <div className="blk">
            <FabricSvg d={d} maxHeight="190mm" />
          </div>
          <p className="note">One layer, pieces opened out flat. Cut in rows from the top. {!one && p.window ? `Window E (${p.winWid + 30} × ${p.winLen + 30}) is cut from vinyl.` : ''}</p>
        </>
      ),
    },
    ...stepPages.map((page, i) => ({
      section: 'Sewing',
      body: (
        <>
          <h2 className="title">Sewing {stepPages.length > 1 ? `${i + 1} of ${stepPages.length}` : ''}</h2>
          {page.map((set) => (
            <div className="blk" key={set.title}>
              <div className="phead">{set.title}</div>
              <div className="steps-grid" style={{ marginTop: '2.5mm' }}>
                {set.steps.map((s, k) => (
                  <div className="step" key={s.text}>
                    <div className="sno">{set.start + k}</div>
                    <div>{s.text}</div>
                    <div className="jig">{s.ref && <span className="pill">{s.ref}</span>}</div>
                  </div>
                ))}
              </div>
              <div className="check-row">
                <div>
                  <span className="pill">Check</span>
                </div>
                <div>{set.check}</div>
              </div>
            </div>
          ))}
        </>
      ),
    })),
    {
      section: 'Estimates and safety',
      body: (
        <>
          <h2 className="title">Estimates and safety</h2>
          <div className="blk">
            <table className="ptable">
              <thead>
                <tr>
                  <th>Estimate</th>
                  <th>Value</th>
                  <th>Formula</th>
                </tr>
              </thead>
              <tbody>
                {d.estimates.map((e) => (
                  <tr key={e.label}>
                    <td>{e.label}</td>
                    <td>{e.value}</td>
                    <td className="grey">{e.formula}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">Estimates from the flat sizes, not tests.</p>
          <div className="sect">Safety</div>
          <ol className="jignotes safety">
            {safety(d).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
          <div className="sign">
            <div>
              <div className="line" />
              <div className="label">Inspected by</div>
            </div>
            <div>
              <div className="line" />
              <div className="label">Date</div>
            </div>
          </div>
        </>
      ),
    },
  ];

  // Full-size template pages.
  for (const piece of d.pieces.filter((q) => q.template)) {
    const t = tiling(piece);
    for (let row = t.ny - 1; row >= 0; row--)
      for (let col = 0; col < t.nx; col++) {
        if (!tileUsed(t, col, row)) continue;
        const where = `row ${t.ny - row} of ${t.ny}, column ${col + 1} of ${t.nx}`;
        pages.push({
          section: `Template ${piece.code}`,
          body: (
            <>
              <div className="thead">
                <span className="phead">
                  {piece.code} {piece.name}
                </span>
                <span className="label">
                  {where} · print at 100% · overlap the grey strips 10{t.turned ? ' · turned 90°' : ''}
                </span>
              </div>
              <Tile piece={piece} col={col} row={row} />
            </>
          ),
        });
      }
  }
  // The assembly map for the taped pages sits before the templates.
  const firstTile = pages.findIndex((s) => s.section.startsWith('Template'));
  if (firstTile >= 0) pages.splice(firstTile, 0, {
    section: 'Template map',
    body: (
      <>
        <h2 className="title">Template map</h2>
        <p className="para">Solid = cut, dashes = stitch, dots = zip stitch line, dash-dot = fold. Print the template pages at 100% or Actual size, never Fit to page.</p>
        <div className="panels two">
          {d.pieces
            .filter((q) => q.template)
            .map((q) => {
              const t = tiling(q);
              return (
                <div className="dpanel" key={q.code}>
                  <div className="phead">
                    {q.code} {q.name}
                  </div>
                  <div className="psub">
                    {t.ny} rows × {t.nx} columns{t.turned ? ', turned 90°' : ''}
                  </div>
                  <PiecePreview piece={q} height={150} />
                </div>
              );
            })}
        </div>
        <svg className="check-square" width="100mm" height="100mm" viewBox="0 0 100 100">
          <rect x={0.15} y={0.15} width={99.7} height={99.7} fill="none" stroke="#000" strokeWidth={0.3} />
          <text x={50} y={51} fontSize={4} textAnchor="middle">
            check: this square is 100 × 100
          </text>
        </svg>
      </>
    ),
  });

  const run = `Dust bag · ${p.dia} dia · ${style}`;
  return (
    <div className="plan">
      {pages.map((s, i) => (
        <section className="page" key={i}>
          <div className="run">
            <span>Dust bag · {s.section}</span>
            <span>
              {run.replace('Dust bag · ', '')} · {date}
            </span>
          </div>
          {s.body}
          <div className="foot">
            <span>
              Dust bag · {s.section} · {d.id}
            </span>
            <span className="ink">{i + 1}</span>
          </div>
        </section>
      ))}
    </div>
  );
}
