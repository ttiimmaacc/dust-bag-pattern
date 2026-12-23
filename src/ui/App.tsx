import { useEffect, useMemo, useRef, useState } from 'react';
import { OWNER_PARAMS, computeDesign, cutListCsv, estimateCsv, hardwareCsv, stockCsv } from '../engine';
import type { Design, Params } from '../engine';
import { Controls } from './Controls';
import { Viewer3D } from './Viewer3D';
import { CutListPanel, DrawingsPanel, EstimatesPanel, FabricPanel, InstructionsPanel, PatternPanel } from './Panels';
import { Plan } from './Plan';
import { UnitsCtx } from './units';
import type { Units } from './units';

const STORE_KEY = 'dust-bag-params-v2';
const UNITS_KEY = 'dust-bag-units-v1';
const TABS = [
  ['model', '3D model'],
  ['drawings', 'Drawings'],
  ['pattern', 'Pattern'],
  ['cut', 'Cut list'],
  ['fabric', 'Fabric layout'],
  ['estimates', 'Estimates'],
  ['steps', 'Instructions'],
  ['plan', 'Build plan'],
] as const;
type Tab = (typeof TABS)[number][0];

function loadParams(): Params {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const p = { ...OWNER_PARAMS, ...JSON.parse(raw) };
      if (computeDesign(p).ok) return p;
    }
  } catch {
    /* storage unavailable */
  }
  return OWNER_PARAMS;
}

function loadUnits(): Units {
  try {
    return localStorage.getItem(UNITS_KEY) === 'in' ? 'in' : 'mm';
  } catch {
    return 'mm';
  }
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const tabFromHash = (): Tab => {
  const h = location.hash.slice(1);
  return TABS.some(([id]) => id === h) ? (h as Tab) : 'model';
};

export function App() {
  // "saved" drives every document. "draft" is what the controls edit and the 3D view previews.
  const [saved, setSaved] = useState<Params>(loadParams);
  const [draft, setDraft] = useState<Params>(saved);
  const [units, setUnitsState] = useState<Units>(loadUnits);
  const setUnits = (u: Units) => {
    setUnitsState(u);
    try {
      localStorage.setItem(UNITS_KEY, u);
    } catch {
      /* storage unavailable */
    }
  };
  // The tab is kept in the URL hash so a view can be linked to directly, e.g. #drawings.
  const [tab, setTabState] = useState<Tab>(tabFromHash);
  const setTab = (t: Tab) => {
    setTabState(t);
    history.replaceState(null, '', t === 'model' ? location.pathname + location.search : `#${t}`);
  };
  useEffect(() => {
    const on = () => setTabState(tabFromHash());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const shown = useMemo(() => computeDesign(saved), [saved]);
  const draftDesign = useMemo(() => computeDesign(draft), [draft]);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);
  const lastValid = useRef<Design>(shown);
  if (draftDesign.ok) lastValid.current = draftDesign;

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(saved));
    } catch {
      /* storage unavailable */
    }
  }, [saved]);

  const save = () => {
    if (draftDesign.ok) setSaved(draft);
  };
  // The zip position is a switch: they apply at once rather than waiting for Save.
  const setNow = (patch: Partial<Params>) => {
    setSaved((p) => ({ ...p, ...patch }));
    setDraft((p) => ({ ...p, ...patch }));
  };
  const print = () => {
    setTab('plan');
    setTimeout(() => window.print(), 150);
  };
  const csv = (kind: 'cut' | 'fabric' | 'hardware' | 'estimates') => {
    const f = { cut: cutListCsv, fabric: stockCsv, hardware: hardwareCsv, estimates: estimateCsv }[kind];
    download(`dust-bag-${shown.id}-${kind}.csv`, f(shown));
  };

  return (
    <UnitsCtx.Provider value={units}>
      <div className="app">
        <header className="top screen-only">
          <div className="brand">
            <h1>Dust bag configurator</h1>
            <p>
              ø{shown.params.dia} mm · {shown.params.build === 'one' ? 'one cut' : shown.params.zip === 'edge' ? 'zip around the edge' : 'zip across the end'} · <span className="mono">{shown.id}</span>
            </p>
          </div>
          <div className="actions">
            <div className="units-seg" role="group" aria-label="How to make it">
              {(['one', 'pieces'] as const).map((b) => (
                <button key={b} className={shown.params.build === b ? 'on' : ''} onClick={() => setNow({ build: b })}>
                  {b === 'one' ? 'One cut' : 'Pieces'}
                </button>
              ))}
            </div>
            {shown.params.build === 'pieces' && <div className="units-seg" role="group" aria-label="Zip position">
              {(['edge', 'across'] as const).map((z) => (
                <button key={z} className={shown.params.zip === z ? 'on' : ''} onClick={() => setNow({ zip: z })}>
                  {z === 'edge' ? 'Edge zip' : 'Across zip'}
                </button>
              ))}
            </div>}
            <div className="units-seg" role="group" aria-label="Units">
              <button className={units === 'mm' ? 'on' : ''} onClick={() => setUnits('mm')}>
                mm
              </button>
              <button className={units === 'in' ? 'on' : ''} onClick={() => setUnits('in')}>
                in
              </button>
            </div>
            <details className="menu">
              <summary>Download CSV</summary>
              <div>
                <button onClick={() => csv('cut')}>Cut list</button>
                <button onClick={() => csv('fabric')}>Fabric layout</button>
                <button onClick={() => csv('hardware')}>Materials</button>
                <button onClick={() => csv('estimates')}>Estimates</button>
              </div>
            </details>
            <button className="primary" onClick={print} disabled={dirty} title={dirty ? 'Save your changes first' : undefined}>
              Print plan / save PDF
            </button>
          </div>
        </header>

        <div className="body">
          <Controls params={draft} design={draftDesign} dirty={dirty} onChange={(patch) => setDraft((p) => ({ ...p, ...patch }))} onReset={() => setDraft(OWNER_PARAMS)} onSave={save} onDiscard={() => setDraft(saved)} onLoadPreset={setDraft} />
          <main className="main">
            <nav className="tabs screen-only" role="tablist">
              {TABS.map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
                  {label}
                </button>
              ))}
            </nav>
            <div className={'content' + (tab === 'model' ? ' fill' : '') + (tab === 'plan' ? ' plan-view' : '')}>
              {tab !== 'model' && dirty && <p className="stale-note screen-only">This shows the last saved design ({shown.id}). Save your changes to update it.</p>}
              {tab === 'model' && <Viewer3D design={lastValid.current} stale={!draftDesign.ok} />}
              {tab === 'drawings' && <DrawingsPanel d={shown} />}
              {tab === 'pattern' && <PatternPanel d={shown} />}
              {tab === 'cut' && <CutListPanel d={shown} />}
              {tab === 'fabric' && <FabricPanel d={shown} />}
              {tab === 'estimates' && <EstimatesPanel d={shown} />}
              {tab === 'steps' && <InstructionsPanel d={shown} />}
              {tab === 'plan' && <Plan d={shown} />}
            </div>
          </main>
        </div>
      </div>
    </UnitsCtx.Provider>
  );
}
