import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { MathText } from '../src/interactive/MathText';
import {
  ChartSchema,
  chartExample,
  chartLimits,
  illustrative,
  validateChart,
} from '../src/interactive/chart';
import ChartView, { chartSpec, chartView } from '../src/interactive/ChartView';

const math = (text: string, inline = false) =>
  renderToStaticMarkup(createElement(MathText, { text, inline }));
const count = (html: string) => html.match(/class="katex"/g)?.length ?? 0;
afterEach(() => vi.restoreAllMocks());

it('renders Markdown, source citations, dollar and bracket math with accessible MathML and multiline matrices', () => {
  const html = math(
    '**Observe** [PDF p. 9]\n\n- $x_i^2+1$\n- \\(\\frac{a}{\\sqrt{b}}\\)\n\n$$\\begin{bmatrix}1&0\\\\2&1\\end{bmatrix}$$\n\n\\[\\begin{aligned}x&=1\\\\y&=2\\end{aligned}\\]',
  );
  expect(html).toContain('<strong>Observe</strong>');
  expect(html).toContain('[PDF p. 9]');
  expect(html).toContain('<ul>');
  expect(count(html)).toBe(4);
  expect(html.match(/class="katex-display"/g)).toHaveLength(2);
  expect(html).toContain('<mfrac>');
  expect(html).toContain('<mtable');
  expect(html).toContain('application/x-tex');
  const inline = math('Check $a=b=0$ and $\\int_0^1 x^2\\,dx$.', true);
  expect(count(inline)).toBe(2);
  expect(inline).not.toContain('<p>');
});
it('leaves currency, escaped delimiters, code spans, nested fences and incomplete math readable', () => {
  const tick = String.fromCharCode(96);
  const source = [
    'It costs $5 and $10.50. \\$plain\\$ and ' + tick + '$x$ or \\(x\\)' + tick + '.',
    '',
    '> ~~~tex',
    '> $$not math$$',
    '> ~~~',
    '',
    '    $raw$',
    '',
    'Then $v=(1,2)$ and \\[unfinished',
  ].join('\n');
  const html = math(source);
  expect(count(html)).toBe(1);
  expect(html).toContain('It costs $5 and $10.50. $plain$');
  expect(html).toContain('<code>$x$ or \\(x\\)</code>');
  expect(html).toContain('$$not math$$');
  expect(html).toContain('$raw$');
  expect(html).toContain('\\[unfinished');
  expect(math('Only $x')).toContain('$x');
});
it('escapes unsafe and malformed formulas, inert links, image syntax and raw markup with finite rendering budgets', () => {
  const html = math(
    [
      '$\\href{https://example.test}{link}$',
      '$\\includegraphics{https://example.test/x}$',
      '$\\htmlClass{evil}{x}$',
      '$\\gdef\\loop{\\loop}\\loop$',
      '$\\frac{1}{$',
      '![caption](https://example.test/img.png) [source](javascript:alert(1))',
      '<img src="https://example.test/hidden" onerror="alert(1)">',
      '<script>alert(1)</script>',
    ].join('\n\n'),
  );
  expect(html).not.toMatch(/<(?:script|img|a|iframe)\b|href=|src="https:/);
  expect(html).toContain('caption');
  expect(html).toContain('source');
  expect(html.match(/class="math-source"/g)).toHaveLength(5);
  expect(count(math('$x$ '.repeat(100)))).toBe(64);
  expect(count(math('$' + 'x'.repeat(2049) + '$'))).toBe(0);
  expect(count(math('$x$ ' + 'a'.repeat(32768)))).toBe(0);
});
it('uses compact trusted chart mappings with quantitative scales, ordered lines, bar baselines and series labels', () => {
  const bar = chartExample('bar'),
    line = chartExample('line'),
    scatter = chartExample('scatter');
  expect(chartSpec(bar, 300)).toMatchObject({
    mark: { type: 'bar' },
    encoding: {
      x: { type: 'nominal', title: 'Category', sort: null },
      y: { scale: { zero: true }, stack: null },
    },
  });
  expect(chartSpec(line, 300)).toMatchObject({
    mark: { type: 'line' },
    encoding: {
      x: { type: 'quantitative', title: 'Time (s)', scale: { zero: false } },
      y: { title: 'Distance (m)' },
      order: { field: 'row', sort: 'ascending' },
      color: { title: 'group', legend: { orient: 'bottom' } },
    },
  });
  expect(chartSpec(scatter, 300)).toMatchObject({
    mark: { type: 'circle' },
    encoding: { x: { type: 'quantitative' }, y: { type: 'quantitative' } },
  });
  expect(ChartSchema.parse({ ...bar, provenance: undefined }).provenance).toBe(illustrative);
  expect(validateChart(bar, { row: 2 })).toBe(true);
  for (const row of [3, -1, 0.1, NaN, Infinity]) expect(validateChart(bar, { row })).toBe(false);
  expect(validateChart(bar, { row: 1, extra: 8 })).toBe(false);
});
it.each(['bar', 'line', 'scatter'] as const)(
  'executes the %s chart locally through the interpreter with no resource loaders',
  async (kind) => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected network request'));
    const c = chartExample(kind);
    const view = chartView(c, 340);
    try {
      const svg = await view.toSVG();
      expect(svg).toContain('<svg');
      expect(svg).toContain('role-mark');
      expect(svg).not.toMatch(/<(?:script|image|a)\b/);
      if (kind === 'line') expect(svg).toContain('role-legend');
      await expect(view.loader().load('https://example.test')).rejects.toThrow('inline data');
      await expect(view.loader().file('data.json')).rejects.toThrow('inline data');
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      view.finalize();
    }
    const html = renderToStaticMarkup(
      createElement(ChartView, {
        spec: c,
        initial: { row: 1 },
        onDiscuss: vi.fn(),
        disabled: false,
      }),
    );
    expect(html).toContain('<table>');
    expect(html).toContain(illustrative);
    expect(html).toContain('<option value="1" selected="">');
    expect(html).toContain('Discuss chart');
  },
);
it('strictly rejects active renderer input, bad field/type references, forged provenance and resource excess', () => {
  const bar = chartExample('bar'),
    scatter = chartExample('scatter');
  for (const patch of [
    { data: { url: 'https://example.test/data' } },
    { url: 'https://example.test' },
    { transform: [{ calculate: '1+1' }] },
    { mark: 'image' },
    { config: {} },
    { signals: [] },
    { expr: 'datum[0]' },
    { title: '<img src=x>' },
    { description: 'https://example.test' },
    { provenance: 'Retrieved external evidence' },
    { x: { ...bar.x, field: 'constructor' } },
    { x: { ...bar.x, field: 'x.dot' } },
    { x: { ...bar.x, type: 'quantitative' } },
    { data: [{ x: 'A', y: '2' }] },
    { data: [{ x: 'A', y: 1, extra: 2 }] },
    {
      data: [
        { x: 'A', y: 1 },
        { x: 'A', y: 2 },
      ],
    },
    { data: [{ x: 'A', y: Infinity }] },
    { data: [{ x: 'A', y: 1e10 }] },
    { data: Array.from({ length: chartLimits.categories + 1 }, (_, i) => ({ x: 'X' + i, y: i })) },
    {
      series: 's',
      data: Array.from({ length: chartLimits.series + 1 }, (_, i) => ({
        x: 'A',
        y: i,
        s: 'S' + i,
      })),
    },
  ])
    expect(ChartSchema.safeParse({ ...bar, ...patch }).success).toBe(false);
  expect(
    ChartSchema.safeParse({ ...scatter, data: Array(chartLimits.rows + 1).fill({ x: 0, y: 2 }) })
      .success,
  ).toBe(false);
  expect(
    ChartSchema.safeParse({
      ...scatter,
      series: 's',
      data: Array(chartLimits.rows).fill({ x: 0, y: 2, s: '化'.repeat(64) }),
    }).success,
  ).toBe(false);
});
