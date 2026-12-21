import { useEffect, useMemo, useRef, useState } from 'react';
import { parse, View, type Loader, type TooltipHandler } from 'vega';
import { compile, type TopLevelSpec } from 'vega-lite';
import { expressionInterpreter } from 'vega-interpreter';
import { ChartSchema, type Chart, validateChart } from './chart';
import './chart.css';

const refuse = async (): Promise<never> => {
  throw new Error('Charts can only display inline data.');
};
const offline: Loader = { load: refuse, sanitize: refuse, http: refuse, file: refuse };
const label = (a: Chart['x']) => (a.unit ? a.label + ' (' + a.unit + ')' : a.label);
const summary = (c: Chart) =>
  c.description ??
  c.title +
    ' · ' +
    c.chartType +
    ' chart of ' +
    label(c.y) +
    ' against ' +
    label(c.x) +
    ', ' +
    c.data.length +
    ' observations.';
function rowText(c: Chart, i: number) {
  const r = c.data[i];
  return [
    c.series && String(r[c.series]),
    label(c.x) + ' ' + r[c.x.field],
    label(c.y) + ' ' + r[c.y.field],
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Map user field names to fixed renderer keys. Only our marks, scales and encodings reach Vega. */
export function chartSpec(input: Chart, width: number): TopLevelSpec {
  const c = ChartSchema.parse(input),
    bar = c.chartType === 'bar',
    line = c.chartType === 'line';
  const values = c.data.map((r, row) => ({
    x: r[c.x.field],
    y: r[c.y.field],
    row,
    tip: rowText(c, row),
    ...(c.series ? { group: r[c.series] } : {}),
  }));
  return {
    description: summary(c),
    width: Math.max(220, Math.min(850, Math.floor(width))),
    height: 250,
    autosize: { type: 'fit', contains: 'padding', resize: true },
    background: 'transparent',
    data: { values },
    mark: bar
      ? { type: 'bar', cornerRadiusEnd: 2 }
      : line
        ? { type: 'line', point: { filled: true, size: 60 } }
        : { type: 'circle', size: 90, opacity: 0.85 },
    encoding: {
      x: bar
        ? {
            field: 'x',
            type: 'nominal',
            title: label(c.x),
            sort: null,
            axis: { labelAngle: 0, labelLimit: 68 },
          }
        : {
            field: 'x',
            type: 'quantitative',
            title: label(c.x),
            scale: { zero: false },
            axis: { tickCount: 5 },
          },
      y: {
        field: 'y',
        type: 'quantitative',
        title: label(c.y),
        scale: { zero: bar },
        axis: { tickCount: 5 },
        stack: null,
      },
      ...(line ? { order: { field: 'row', type: 'quantitative', sort: 'ascending' } } : {}),
      ...(c.series
        ? {
            color: {
              field: 'group',
              type: 'nominal',
              title: c.series,
              legend: { orient: 'bottom', columns: 2, labelLimit: 80 },
            },
            ...(bar ? { xOffset: { field: 'group', type: 'nominal' } } : {}),
          }
        : {}),
      tooltip: { field: 'tip', type: 'nominal' },
    },
    config: {
      font: 'system-ui',
      view: { stroke: null },
      mark: { color: '#32674e' },
      axis: {
        domainColor: '#abbcaf',
        gridColor: '#e1e7de',
        labelColor: '#394b41',
        titleColor: '#23382e',
        titlePadding: 8,
        labelFontSize: 11,
        titleFontSize: 12,
      },
      range: {
        category: [
          '#27674c',
          '#b04f28',
          '#415fb7',
          '#94628e',
          '#7e690a',
          '#077c85',
          '#964049',
          '#6350a4',
        ],
      },
    },
  };
}

export function chartView(spec: Chart, width: number, tooltip?: TooltipHandler) {
  const runtime = parse(compile(chartSpec(spec, width)).spec, undefined, { ast: true });
  return new View(runtime, {
    renderer: 'svg',
    expr: expressionInterpreter,
    loader: offline,
    tooltip,
  });
}

interface Props {
  spec: Chart;
  initial?: Record<string, number>;
  onDiscuss: (values: Record<string, number>) => void;
  disabled: boolean;
}

export default function ChartPanel({ spec, initial, onDiscuss, disabled }: Props) {
  // Repository snapshots are deep copies. Unrelated transcript updates should keep this View.
  const signature = JSON.stringify(spec);
  const c = useMemo(() => ChartSchema.parse(JSON.parse(signature)), [signature]);
  const host = useRef<HTMLDivElement>(null);
  const [row, setRow] = useState(initial && validateChart(c, initial) ? initial.row : 0);
  const [tip, setTip] = useState(''),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    const target = host.current!;
    let view: View | undefined,
      observer: ResizeObserver | undefined,
      disposed = false,
      frame = 0;
    let width = target.clientWidth;
    const fail = () => {
      if (!disposed) setFailed(true);
    };
    setFailed(false);
    try {
      view = chartView(c, width, (_handler, _event, _item, value) => {
        if (!disposed) setTip(typeof value === 'string' ? value : '');
      });
      view.initialize(target).addEventListener('click', (_event, item) => {
        const i = item?.datum?.row;
        if (!disposed && validateChart(c, { row: i })) setRow(i);
      });
      void view.runAsync().catch(fail);
      observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          if (!view || disposed || target.clientWidth === width) return;
          width = target.clientWidth;
          void view
            .width(Math.max(220, Math.min(850, width)))
            .runAsync()
            .catch(fail);
        });
      });
      observer.observe(target);
    } catch {
      fail();
    }
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      view?.finalize();
      target.replaceChildren();
    };
  }, [c]);
  return (
    <figure data-testid="chart" className="study-chart">
      <figcaption>
        <strong>{c.title}</strong>
        <span>{c.provenance}</span>
      </figcaption>
      {c.description && <p>{c.description}</p>}
      <div
        className="study-chart-plot"
        role="img"
        aria-label={summary(c)}
        ref={host}
        hidden={failed}
      />
      {failed ? (
        <p role="status">Chart rendering failed. The data table is available below.</p>
      ) : (
        <div className="study-chart-tip" role="tooltip" hidden={!tip}>
          {tip}
        </div>
      )}
      <details open={failed || undefined}>
        <summary>Show chart data</summary>
        <div className="study-chart-table">
          <table>
            <caption>{c.title}</caption>
            <thead>
              <tr>
                {c.series && <th scope="col">{c.series}</th>}
                <th scope="col">{label(c.x)}</th>
                <th scope="col">{label(c.y)}</th>
              </tr>
            </thead>
            <tbody>
              {c.data.map((r, i) => (
                <tr key={i} data-selected={row === i}>
                  {c.series && <td>{r[c.series]}</td>}
                  <td>{r[c.x.field]}</td>
                  <td>{r[c.y.field]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <label>
        Selected data row
        <select value={row} onChange={(e) => setRow(Number(e.target.value))}>
          {c.data.map((_, i) => (
            <option key={i} value={i}>
              {rowText(c, i)}
            </option>
          ))}
        </select>
      </label>
      <button disabled={disabled} onClick={() => onDiscuss({ row })}>
        Discuss chart
      </button>
    </figure>
  );
}
