import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Minus, Plus, RotateCcw } from 'lucide-react';
import JXG from 'jsxgraph';
import { evaluate, parseExpression, sampleCurve } from './expression';
import { geometryShapes, planeValues, validatePlane, type Geometry, type Plot } from './planes';
import './plane.css';

type Spec = Plot | Geometry;
type Values = Record<string, number>;
type View = { zoom: number; x: number; y: number };
const home: View = { zoom: 0, x: 0, y: 0 };
const colors = ['#146557', '#a2411f', '#5d4c9c', '#086697'];
const color = (i: number) => colors[i % colors.length];
const dashes = [0, 2, 3, 1];
const dash = (i: number) => dashes[i % dashes.length];
const print = (n: number) => (Number.isFinite(n) ? String(Number(n.toPrecision(6))) : 'undefined');
const xy = ([x, y]: number[]) => '(' + print(x) + ', ' + print(y) + ')';
function visible([a, b]: [number, number], zoom: number, offset: number): [number, number] {
  const width = (b - a) / 2 ** (zoom / 2);
  const center = (a + b) / 2 + (b - a) * offset;
  return [center - width / 2, center + width / 2];
}
function seriesStyle(i: number) {
  return {
    name: '',
    strokeColor: color(i),
    strokeWidth: 2.5,
    dash: dash(i),
    fixed: true,
    withLabel: false,
    highlight: false,
  };
}

/** Only app-owned numeric coordinates ever enter JSXGraph. Labels stay in React text nodes. */
function drawObjects(board: JXG.Board, spec: Spec) {
  if ('functions' in spec) {
    const names = spec.parameters?.map((p) => p.name);
    const series = spec.functions.map((f, i) => ({
      root: parseExpression(f.expression, names),
      curve: board.create('curve', [[NaN], [NaN]], seriesStyle(i)) as JXG.Curve,
    }));
    return (values: Values, x: [number, number], y: [number, number]) => {
      let any = false;
      for (const { root, curve } of series) {
        const { xs, ys } = sampleCurve(root, x, y, values);
        if (ys.some((v) => v >= y[0] && v <= y[1])) any = true;
        curve.dataX = xs.length ? xs : [NaN];
        curve.dataY = ys.length ? ys : [NaN];
      }
      return any;
    };
  }
  const vertices = geometryShapes(spec).map((obj, i) => {
    const style = seriesStyle(i);
    const points = obj.coords.map((c) =>
      board.create('point', c, {
        ...style,
        visible: obj.kind === 'point',
        size: 3,
        fillColor: color(i),
      }),
    );
    if (obj.kind === 'vector') board.create('arrow', points, style);
    if (obj.kind === 'segment') board.create('segment', points, style);
    if (obj.kind === 'polygon')
      board.create('polygon', points, {
        fixed: true,
        withLabel: false,
        fillOpacity: 0.12,
        fillColor: color(i),
        borders: style,
      });
    return points;
  });
  return (values: Values) => {
    for (const [i, obj] of geometryShapes(spec, values.scale ?? 1).entries())
      obj.coords.forEach((c, k) => vertices[i][k].setPositionDirectly(JXG.COORDS_BY_USER, c));
    return true;
  };
}

function Graph({ spec, values, view }: { spec: Spec; values: Values; view: View }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = 'plane-' + useId().replace(/[^a-z0-9]/gi, '');
  const schedule = useRef<() => void>(() => {});
  const current = useRef({ values, view });
  const [message, setMessage] = useState('');
  useLayoutEffect(() => {
    current.current = { values, view };
    schedule.current();
  }, [values, view]);
  useLayoutEffect(() => {
    const host = ref.current!;
    let board: JXG.Board | undefined, update: ReturnType<typeof drawObjects> | undefined;
    let frame = 0,
      width = 0,
      height = 0,
      failed = false;
    const dispose = () => {
      if (board) {
        JXG.JSXGraph.freeBoard(board);
        board = undefined;
      }
    };
    function render() {
      frame = 0;
      const w = host.clientWidth,
        h = host.clientHeight;
      if (failed || w < 10 || h < 10) return;
      try {
        const { values, view } = current.current;
        const x = visible(spec.xRange, view.zoom, view.x),
          y = visible(spec.yRange, view.zoom, view.y);
        const bounds: [number, number, number, number] = [x[0], y[1], x[1], y[0]];
        const equal = !('functions' in spec);
        if (!board) {
          board = JXG.JSXGraph.initBoard(host, {
            boundingbox: bounds,
            keepaspectratio: equal,
            renderer: 'svg',
            axis: true,
            showNavigation: false,
            showCopyright: false,
            showInfobox: false,
            registerEvents: false,
            pan: { enabled: false },
            zoom: false,
            resize: { enabled: false, throttle: 100 },
          });
          board.suspendUpdate();
          update = drawObjects(board, spec);
          board.unsuspendUpdate();
          width = w;
          height = h;
        }
        if (w !== width || h !== height) {
          board.resizeContainer(w, h, true, true);
          width = w;
          height = h;
        }
        board.setBoundingBox(bounds, equal);
        const any = update!(values, x, y);
        board.fullUpdate();
        setMessage(
          any ? '' : 'No sampled points are visible here. Try a different view or parameter.',
        );
      } catch {
        failed = true;
        dispose();
        setMessage('The diagram could not render. Its values are shown below.');
      }
    }
    schedule.current = () => {
      if (!frame && !failed) frame = requestAnimationFrame(render);
    };
    const resize = new ResizeObserver(schedule.current);
    resize.observe(host);
    schedule.current();
    return () => {
      schedule.current = () => {};
      resize.disconnect();
      cancelAnimationFrame(frame);
      dispose();
    };
  }, [spec]);
  return (
    <>
      <div
        className="plane-frame"
        role="img"
        aria-label={spec.title ?? ('functions' in spec ? 'Function graph' : 'Geometry diagram')}
      >
        <div id={id} data-testid="plane" className="plane-board" ref={ref} aria-hidden="true" />
        <span className="plane-y">{spec.yLabel ?? 'y'}</span>
        <span className="plane-x">{spec.xLabel ?? 'x'}</span>
      </div>
      {message && <small role="status">{message}</small>}
    </>
  );
}

function Legend({ spec, values }: { spec: Spec; values: Values }) {
  const entries =
    'functions' in spec
      ? spec.functions.map((f) => {
          const ast = parseExpression(
            f.expression,
            spec.parameters?.map((p) => p.name),
          );
          const [a, b] = spec.xRange;
          const samples = [a, (a + b) / 2, b]
            .map((x) => xy([x, evaluate(ast, x, values)]))
            .join(' · ');
          return { label: f.label, detail: f.expression + ' · ' + samples };
        })
      : geometryShapes(spec, values.scale ?? 1).map((o) => {
          let detail = o.coords.map(xy).join(o.kind === 'vector' ? ' → ' : ' · ');
          if (o.kind === 'vector') {
            const [[x0, y0], [x1, y1]] = o.coords;
            const dx = x1 - x0,
              dy = y1 - y0,
              length = Math.hypot(dx, dy);
            detail += ' · length ' + print(length);
            if (length)
              detail += ' · ' + Number(((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1)) + '°';
          }
          return { label: o.label, detail };
        });
  return (
    <ul className="plane-legend">
      {entries.map((e, i) => (
        <li key={i}>
          <svg aria-hidden="true" width="26" height="12">
            <line
              x1="0"
              x2="26"
              y1="6"
              y2="6"
              stroke={color(i)}
              strokeWidth="3"
              strokeDasharray={['none', '5 3', '10 4', '2 2'][i % 4]}
            />
          </svg>
          <span>
            <strong>{e.label}</strong> {e.detail}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function Plane({
  spec: input,
  initial,
  onDiscuss,
  disabled,
}: {
  spec: Spec;
  initial?: Values;
  onDiscuss: (v: Values) => void;
  disabled: boolean;
}) {
  // The repository clones whole snapshots on unrelated writes. Keep one board per immutable spec.
  const signature = JSON.stringify(input);
  const spec = useMemo<Spec>(() => JSON.parse(signature), [signature]);
  const [values, setValues] = useState(() =>
    planeValues(spec, initial && validatePlane(spec, initial) ? initial : undefined),
  );
  const [view, setView] = useState(home);
  const sliders =
    'functions' in spec
      ? (spec.parameters ?? [])
      : spec.scale
        ? [{ name: 'scale', ...spec.scale }]
        : [];
  function pan(axis: 'x' | 'y', by: number) {
    setView((v) => ({ ...v, [axis]: Math.max(-1, Math.min(1, v[axis] + by / 2 ** (v.zoom / 2))) }));
  }
  return (
    <div className="study-plane">
      <div className="plane-heading">
        <strong>{spec.title ?? ('functions' in spec ? 'Function graph' : 'Geometry')}</strong>
        <div className="plane-tools" role="group" aria-label="Graph view">
          {[
            {
              name: 'Zoom in graph',
              Icon: Plus,
              act: () => setView((v) => ({ ...v, zoom: v.zoom + 1 })),
              blocked: view.zoom >= 4,
            },
            {
              name: 'Zoom out graph',
              Icon: Minus,
              act: () => setView((v) => ({ ...v, zoom: v.zoom - 1 })),
              blocked: view.zoom <= -2,
            },
            {
              name: 'Pan graph left',
              Icon: ArrowLeft,
              act: () => pan('x', -0.2),
              blocked: view.x <= -1,
            },
            {
              name: 'Pan graph right',
              Icon: ArrowRight,
              act: () => pan('x', 0.2),
              blocked: view.x >= 1,
            },
            { name: 'Pan graph up', Icon: ArrowUp, act: () => pan('y', 0.2), blocked: view.y >= 1 },
            {
              name: 'Pan graph down',
              Icon: ArrowDown,
              act: () => pan('y', -0.2),
              blocked: view.y <= -1,
            },
          ].map(({ name, Icon, act, blocked }) => (
            <button
              type="button"
              key={name}
              title={name}
              aria-label={name}
              disabled={blocked}
              onClick={act}
            >
              <Icon size={15} />
            </button>
          ))}
        </div>
      </div>
      <Graph spec={spec} values={values} view={view} />
      <Legend spec={spec} values={values} />
      {sliders.map((p) => (
        <label className="plane-control" key={p.name}>
          <span>{p.name}</span>
          <input
            type="range"
            aria-label={p.name}
            min={p.min}
            max={p.max}
            step={p.step}
            value={values[p.name]}
            onChange={(e) =>
              setValues(planeValues(spec, { ...values, [p.name]: e.target.valueAsNumber }))
            }
          />
          <output>{print(values[p.name])}</output>
        </label>
      ))}
      {'functions' in spec &&
        spec.functions.some((f) => /(?:sin|cos|tan|log|ln)\(/.test(f.expression)) && (
          <small>Angles in radians. log and ln use base e.</small>
        )}
      {!('functions' in spec) && spec.scale && (
        <small>Scale all coordinates about the origin.</small>
      )}
      <div className="plane-actions">
        <button
          type="button"
          onClick={() => {
            setView(home);
            setValues(planeValues(spec));
          }}
        >
          <RotateCcw size={13} /> Reset graph
        </button>
        <button
          type="button"
          className="primary"
          disabled={disabled}
          onClick={() => onDiscuss({ ...values })}
        >
          Discuss graph
        </button>
      </div>
    </div>
  );
}
