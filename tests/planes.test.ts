import { describe, expect, it } from 'vitest';
import { evaluate, parseExpression, sampleCurve, SAMPLES } from '../src/interactive/expression';
import {
  GeometrySchema,
  geometryExample,
  geometryShapes,
  planeValues,
  PlotSchema,
  plotExample,
  validatePlane,
} from '../src/interactive/planes';

describe('bounded function grammar', () => {
  it('evaluates precedence, right-associative powers, radians, natural logs and declared values', () => {
    const solve = (s: string) => evaluate(parseExpression(s, ['a']), 3, { a: 2 });
    expect(solve('-x^2')).toBe(-9);
    expect(solve('(-x)^2')).toBe(9);
    expect(solve('2^3^2')).toBe(512);
    expect(solve('x^-2')).toBeCloseTo(1 / 9);
    expect(solve('a*x^2+1')).toBe(19);
    expect(solve('sin(pi/2)+cos(0)+log(e)+ln(e)+log10(100)')).toBeCloseTo(6);
    expect(solve('sqrt(abs(-16))+2.5e-1')).toBeCloseTo(4.25);
  });
  it('rejects programs, property access, unknown/implicit syntax and excessive work', () => {
    for (const bad of [
      'window.alert(1)',
      'x.constructor',
      '__proto__',
      'this',
      '{}',
      'x => 1',
      'eval(1)',
      'Function("return 1")',
      'import("foo")',
      '2x',
      'a(x)',
      'y+1',
      'x;alert(1)',
      'x=2',
      '2**3',
      'sqrt()',
      'sin(x,2)',
      'x[0]',
      'a+b',
      'x^10000',
      '2^2^2^2',
      '1e99',
      '('.repeat(18) + 'x' + ')'.repeat(18),
      'x+'.repeat(42) + '1',
    ])
      expect(() => parseExpression(bad), bad).toThrow();
    expect(
      PlotSchema.safeParse({
        ...plotExample,
        functions: [{ label: 'unsafe', expression: 'fetch(x)' }],
      }).success,
    ).toBe(false);
  });
  it('does not join reciprocal or tangent branches, even when the pole falls between samples', () => {
    const gap = (s: string) => sampleCurve(parseExpression(s), [-2, 2], [-10, 10], {});
    for (const s of ['1/x', '0.001/(x-0.003)', 'tan(x)', 'x^-1']) {
      const { xs, ys } = gap(s);
      expect(ys.some(Number.isNaN), s).toBe(true);
      expect(xs.length).toBeLessThanOrEqual(2 * (SAMPLES + 1));
      expect(xs.length).toBe(ys.length);
    }
    for (const s of ['sqrt(x)', 'log(x)']) {
      expect(gap(s).xs.every((x) => x >= 0)).toBe(true);
      expect(evaluate(parseExpression(s), -1)).toBeNaN();
    }
    for (const s of ['1/0', 'log(0)', 'tan(pi/2)', 'exp(9000)', '0^-2', 'x^x'])
      expect(evaluate(parseExpression(s), 100)).toBeNaN();
    expect(gap('sqrt(-1)').ys).toHaveLength(0);
  });
  it('requires finite ordered axes, distinct useful sliders and exact submitted grid values', () => {
    const s = PlotSchema.parse(plotExample);
    expect(planeValues(s)).toEqual({ a: 1 });
    expect(validatePlane(s, { a: 1.25 })).toBe(true);
    for (const bad of [{}, { a: 2.25 }, { a: 1.1 }, { a: NaN }, { a: 1, b: 1 }])
      expect(validatePlane(s, bad as Record<string, number>)).toBe(false);
    const p = plotExample.parameters![0];
    for (const changes of [
      { xRange: [1, 1] },
      { yRange: [2, -2] },
      { xRange: [Infinity, 2] },
      { title: '<b>x</b>' },
      { href: 'https://example.com' },
      { functions: Array(5).fill(plotExample.functions[0]) },
      { parameters: [p, p] },
      ...['x', '__proto__', 'constructor', 'sin', 'pi', 'b'].map((name) => ({
        parameters: [{ ...p, name }],
      })),
      { parameters: [{ ...p, step: 0 }] },
      { parameters: [{ ...p, initial: 1.1 }] },
    ])
      expect(PlotSchema.safeParse({ ...s, ...changes }).success).toBe(false);
  });
});

describe('validated Cartesian geometry', () => {
  it('recomputes sums of vector differences and matrix transforms on scale and resets to original coordinates', () => {
    const spec = GeometrySchema.parse({
      ...geometryExample,
      vectors: geometryExample.vectors!.slice(0, 2),
      relations: [
        { id: 'sum', label: 'u + v', kind: 'sum', left: 'u', right: 'v' },
        {
          id: 'turn',
          label: 'quarter turn',
          kind: 'transform',
          source: 'sum',
          matrix: [
            [0, -1],
            [1, 0],
          ],
        },
      ],
    });
    expect(geometryShapes(spec).map((x) => x.coords.at(-1))).toEqual([
      [2, 1],
      [5, 3],
      [5, 3],
      [-3, 5],
    ]);
    const before = planeValues(spec),
      moved = planeValues(spec, { scale: 1.25 });
    expect(moved).toMatchObject({ 'sum.x': 6.25, 'sum.y': 3.75, 'turn.x': -3.75, 'turn.y': 6.25 });
    expect(validatePlane(spec, moved)).toBe(true);
    expect(validatePlane(spec, { ...moved, 'sum.x': 9 })).toBe(false);
    expect(validatePlane(spec, { ...moved, scale: 1.125 })).toBe(false);
    expect(validatePlane(spec, { scale: 1 })).toBe(false);
    expect(planeValues(spec)).toEqual(before);
  });
  it('accepts typed points, segments and polygons and rejects cycles, unknown references, invalid coordinates and resource loads', () => {
    const pt = { id: 'p', label: 'P', at: [0, 1] };
    const spec = GeometrySchema.parse({
      points: [pt],
      segments: [{ id: 'l', label: 'L', from: [0, 0], to: [3, 4] }],
      polygons: [
        {
          id: 't',
          label: 'T',
          vertices: [
            [0, 0],
            [1, 0],
            [1, 1],
          ],
        },
      ],
    });
    expect(geometryShapes(spec).map((o) => o.kind)).toEqual(['point', 'segment', 'polygon']);
    const relation = { id: 'r', label: 'R', kind: 'sum', left: 'u', right: 'r' };
    for (const bad of [
      {},
      { points: [pt, pt] },
      { points: [{ ...pt, at: [1] }] },
      { points: [{ ...pt, at: [0, NaN] }] },
      { points: [{ ...pt, label: 'javascript:alert(1)' }] },
      { points: Array.from({ length: 13 }, (_, i) => ({ ...pt, id: 'p' + i })) },
      { ...geometryExample, relations: [relation] },
      { ...geometryExample, relations: [{ ...relation, right: 'bad' }] },
      {
        ...geometryExample,
        relations: [
          { ...relation, right: 's' },
          { ...relation, id: 's' },
        ],
      },
      {
        ...geometryExample,
        relations: [{ id: 't', label: 'T', kind: 'transform', source: 'u', matrix: [[1, 2], [1]] }],
      },
      { ...geometryExample, scale: { min: -1, max: 1, initial: 0, step: 1 } },
      { ...geometryExample, onDrag: 'fetch()' },
      { vectors: [{ id: 'a', label: 'A', from: [1, 2], to: [0, 1, 2] }] },
    ])
      expect(GeometrySchema.safeParse(bad).success).toBe(false);
  });
});
