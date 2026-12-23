import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { Design } from '../engine';
import { r1 } from '../engine';

type ViewName = 'iso' | 'side' | 'top' | 'end';
const VIEWS: [ViewName, string, [number, number, number]][] = [
  ['iso', '3D', [0.7, 0.35, 0.8]],
  ['side', 'Side', [0, 0, 1]],
  ['top', 'Window', [0, 1, 0.0001]],
  ['end', 'Far end', [1, 0, 0]],
];
const FABRIC = '#ece9e2';
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Points round the bag at x. The angle is measured from the window side (top). */
const ring = (x: number, r: number, a0 = -180, a1 = 180): [number, number, number][] =>
  Array.from({ length: 73 }, (_, i) => {
    const a = rad(a0 + ((a1 - a0) * i) / 72);
    return [x, r * Math.cos(a), r * Math.sin(a)];
  });

interface Info { code: string; name: string; note: string }

function Surface({ info, selected, onSelect, color = FABRIC, opacity = 1, position, rotation, children }: { info: Info; selected: string | null; onSelect: (i: Info) => void; color?: string; opacity?: number; position?: [number, number, number]; rotation?: [number, number, number]; children: ReactNode }) {
  return (
    <mesh
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(info);
      }}
    >
      {children}
      <meshStandardMaterial color={selected === info.code ? '#a9c4f0' : color} roughness={0.95} side={THREE.DoubleSide} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
}

function Bag({ d, explode, open, selected, onSelect }: { d: Design; explode: number; open: number; selected: string | null; onSelect: (i: Info) => void }) {
  const p = d.params;
  const g = d.geo;
  const piece = (code: string): Info => {
    const q = d.pieces.find((x) => x.code === code)!;
    return { code, name: q.name, note: `${r1(q.w)} × ${r1(q.h)} cut, opened out. ${q.note}` };
  };
  const x0 = -p.length / 2;
  const x1 = x0 + p.neckLen;
  const x2 = x1 + p.shoulderLen;
  const x3 = x0 + p.length;
  const gap = 90 * explode;
  const axis: [number, number, number] = [0, 0, -Math.PI / 2];
  const winA = p.winWid / g.R;
  const half = p.zipArc / 2;
  const s = { selected, onSelect };
  return (
    <group>
      <group position={[-2 * gap, 0, 0]}>
        <Surface {...s} info={piece('D')} position={[x0 + p.neckLen / 2, 0, 0]} rotation={axis}>
          <cylinderGeometry args={[g.r, g.r, p.neckLen, 72, 1, true]} />
        </Surface>
        <Line points={ring(x0 + p.casing, g.r + 1)} color="#888" lineWidth={1} dashed dashSize={6} gapSize={4} />
        <Line points={ring(x0 + p.casing / 2, g.r + p.cordDia / 2)} color="#555" lineWidth={3} />
      </group>
      <group position={[-gap, 0, 0]}>
        <Surface {...s} info={piece('B')} position={[(x1 + x2) / 2, 0, 0]} rotation={axis}>
          <cylinderGeometry args={[g.R, g.r, p.shoulderLen, 72, 1, true]} />
        </Surface>
        <Line points={ring(x1, g.r + 0.5)} color="#666" lineWidth={1} />
      </group>
      <group>
        <Surface {...s} info={piece('A')} position={[(x2 + x3) / 2, 0, 0]} rotation={axis}>
          <cylinderGeometry args={[g.R, g.R, g.body, 96, 1, true]} />
        </Surface>
        <Line points={ring(x2, g.R + 0.5)} color="#666" lineWidth={1} />
        <Line points={[[x2, -g.R - 0.5, 0], [x3, -g.R - 0.5, 0]]} color="#666" lineWidth={1} />
        {p.window && (
          // Cylinder angle 3π/2 is the top once the axis lies along X.
          <Surface {...s} info={piece('E')} color="#7fb4d6" opacity={0.75} position={[x2 + p.winStart + p.winLen / 2, 0, 0]} rotation={axis}>
            <cylinderGeometry args={[g.R + 1.5, g.R + 1.5, p.winLen, 16, 1, true, 1.5 * Math.PI - winA / 2, winA]} />
          </Surface>
        )}
      </group>
      <group position={[gap * 1.5, 0, 0]}>
        {p.zip === 'edge' ? (
          <>
            {/* The end swings on the hinge at the body seam. */}
            <group position={[x3, -g.R, 0]} rotation={[0, 0, -rad(100) * open]}>
              <group position={[0, g.R, 0]}>
                <Surface {...s} info={piece('C')} rotation={[0, Math.PI / 2, 0]}>
                  <circleGeometry args={[g.R, 96]} />
                </Surface>
                <Line points={ring(1, g.R - p.zipGap / 2, -half, half)} color="#111" lineWidth={4} />
              </group>
            </group>
            <Line points={ring(x3, g.R + 1, -half, half)} color="#111" lineWidth={4} />
            <Line points={ring(x3, g.R + 1, half, 360 - half)} color="#c2452d" lineWidth={2} />
          </>
        ) : (
          <>
            {/* The halves meet on a level line: the zip ends sit at the two sides. */}
            {([1, -1] as const).map((side) => (
              <group key={side} position={[x3, side * open * 40, 0]}>
                <Surface {...s} info={piece('C')} rotation={[0, Math.PI / 2, 0]}>
                  <circleGeometry args={[g.R, 48, side > 0 ? 0 : Math.PI, Math.PI]} />
                </Surface>
                <Line points={[[1.5, side, -g.R], [1.5, side, g.R]]} color="#111" lineWidth={3} />
              </group>
            ))}
            <Line points={ring(x3, g.R + 0.5)} color="#666" lineWidth={1} />
          </>
        )}
      </group>
    </group>
  );
}

/** Body closing to the flat sewn end: a circle that squashes to a line half the circumference long. */
function flatEnd(R: number, len: number) {
  const n = 96;
  const rows = 16;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    for (let i = 0; i <= n; i++) {
      const a = -180 + (360 * i) / n;
      const flat = ((Math.PI * R) / 2) * (Math.abs(a) <= 90 ? a / 90 : Math.sign(a) * (2 - Math.abs(a) / 90));
      pos.push(len * t, R * Math.cos(rad(a)) * Math.cos((t * Math.PI) / 2), R * Math.sin(rad(a)) * (1 - t) + flat * t);
    }
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) {
      const k = j * (n + 1) + i;
      idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The shape when full is approximate: only the diameter, neck and taper come from the pattern. */
function OneCutBag({ d, explode, selected, onSelect }: { d: Design; explode: number; selected: string | null; onSelect: (i: Info) => void }) {
  const p = d.params;
  const g = d.geo;
  const info: Info = { code: 'A', name: 'Bag', note: `${d.one.w} × ${d.one.h}, one rectangle` };
  const endLen = g.R * 0.85;
  const body = Math.max(60, p.fabricWidth - p.neckLen - p.shoulderLen - g.R - 40);
  const total = p.neckLen + p.shoulderLen + body + endLen;
  const x0 = -total / 2;
  const x1 = x0 + p.neckLen;
  const x2 = x1 + p.shoulderLen;
  const x3 = x2 + body;
  const neck = p.outletMax / 2 + 3;
  const axis: [number, number, number] = [0, 0, -Math.PI / 2];
  const s = { selected, onSelect, info };
  const gap = 60 * explode;
  return (
    <group>
      <Surface {...s} position={[x0 + p.neckLen / 2 - gap, 0, 0]} rotation={axis}>
        <cylinderGeometry args={[neck, neck, p.neckLen, 72, 1, true]} />
      </Surface>
      {/* The hose clamp. */}
      <Line points={ring(x0 + p.neckLen / 2 - gap, neck + 3)} color="#555" lineWidth={6} />
      <Surface {...s} position={[(x1 + x2) / 2 - gap, 0, 0]} rotation={axis}>
        <cylinderGeometry args={[g.R, neck, p.shoulderLen, 72, 1, true]} />
      </Surface>
      <Surface {...s} position={[(x2 + x3) / 2, 0, 0]} rotation={axis}>
        <cylinderGeometry args={[g.R, g.R, body, 96, 1, true]} />
      </Surface>
      <Surface {...s} position={[x3, 0, 0]}>
        <primitive object={flatEnd(g.R, endLen)} attach="geometry" />
      </Surface>
      <Line points={[[x3 + endLen, 0, (-Math.PI * g.R) / 2], [x3 + endLen, 0, (Math.PI * g.R) / 2]]} color="#111" lineWidth={3} />
    </group>
  );
}

function CameraRig({ view, size }: { view: { name: ViewName; n: number }; size: number }) {
  const { camera, controls, size: canvas } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: { target: THREE.Vector3; update: () => void } | null; size: { width: number; height: number } };
  const narrow = canvas.width < canvas.height;
  useEffect(() => {
    const dir = VIEWS.find((v) => v[0] === view.name)![2];
    const dist = (size * 0.75) / Math.tan((camera.fov * Math.PI) / 360) / (narrow ? 0.7 : 1);
    camera.position.set(...dir).normalize().multiplyScalar(dist);
    camera.lookAt(0, 0, 0);
    controls?.target.set(0, 0, 0);
    controls?.update();
    // Only a view button or a change of overall size moves the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, controls, narrow]);
  return null;
}

export function Viewer3D({ design: d, stale }: { design: Design; stale: boolean }) {
  const [view, setView] = useState<{ name: ViewName; n: number }>({ name: 'iso', n: 0 });
  const [explode, setExplode] = useState(0);
  const [open, setOpen] = useState(0);
  const [sel, setSel] = useState<Info | null>(null);
  return (
    <div className="viewer">
      <Canvas camera={{ fov: 30, near: 10, far: 30000, position: [1200, 700, 1400] }} dpr={[1, 2]} onPointerMissed={() => setSel(null)}>
        <color attach="background" args={['#d9d6cf']} />
        <ambientLight intensity={1} />
        <directionalLight position={[500, 1000, 800]} intensity={1.6} />
        <directionalLight position={[-700, 200, -500]} intensity={0.7} />
        {d.params.build === 'one' ? <OneCutBag d={d} explode={explode} selected={sel?.code ?? null} onSelect={setSel} /> : <Bag d={d} explode={explode} open={open} selected={sel?.code ?? null} onSelect={setSel} />}
        <OrbitControls makeDefault enableDamping={false} minDistance={200} maxDistance={8000} />
        <CameraRig view={view} size={Math.max(d.params.length, d.params.dia)} />
      </Canvas>
      <div className="viewer-bar">
        <div className="seg" role="group" aria-label="View">
          {VIEWS.map(([v, label]) => (
            <button key={v} className={view.name === v ? 'on' : ''} onClick={() => setView({ name: v, n: view.n + 1 })}>
              {label}
            </button>
          ))}
        </div>
        <label className="slider-inline">
          Explode
          <input type="range" min={0} max={1} step={0.01} value={explode} onChange={(e) => setExplode(Number(e.target.value))} />
        </label>
        {d.params.build === 'pieces' && (
          <label className="slider-inline">
            Open zip
            <input type="range" min={0} max={1} step={0.01} value={open} onChange={(e) => setOpen(Number(e.target.value))} />
          </label>
        )}
      </div>
      {stale && <div className="viewer-stale">Showing the last valid design. Fix the issues listed on the left to update it.</div>}
      <div className="viewer-info">
        {sel ? (
          <>
            <strong>
              {sel.code} · {sel.name}
            </strong>
            <span className="muted">{sel.note}</span>
          </>
        ) : (
          <span className="muted">{d.params.build === 'one' ? 'Drag to orbit, scroll to zoom. The dark lines are the clamp and the sewn end. The full shape is approximate.' : `Drag to orbit, scroll to zoom, click a piece. Black is zip${d.params.zip === 'edge' ? ', red is the sewn hinge' : ''}.`}</span>
        )}
      </div>
    </div>
  );
}
