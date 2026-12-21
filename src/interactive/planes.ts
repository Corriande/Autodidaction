import { z } from 'zod';
import { parameterName, parseExpression } from './expression';

const label = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine((s) => !/[<>]|(?:https?|javascript|data):/i.test(s));
const number = z.number().min(-10000).max(10000);
const pair = z.tuple([number, number]);
const range = pair.refine(
  ([lo, hi]) => hi - lo >= 0.01,
  'Axis bounds must be ordered and at least 0.01 apart.',
);
const base = {
  title: label.optional(),
  xLabel: label.optional(),
  yLabel: label.optional(),
  xRange: range.default([-5, 5]),
  yRange: range.default([-5, 5]),
};
const slider = z.strictObject({
  min: number,
  max: number,
  step: number.positive().min(0.0001),
  initial: number,
});
type Slider = z.infer<typeof slider>;
function onGrid(s: Slider, n: number) {
  const index = (n - s.min) / s.step;
  return (
    Number.isFinite(n) && n >= s.min && n <= s.max && Math.abs(Math.round(index) - index) < 1e-7
  );
}
function validSlider(s: Slider) {
  return (
    s.min < s.max && (s.max - s.min) / s.step <= 10000 && onGrid(s, s.max) && onGrid(s, s.initial)
  );
}
const parameter = slider
  .extend({ name: z.string().refine(parameterName) })
  .refine(validSlider, 'Invalid slider bounds, step or initial value.');
export const PlotSchema = z
  .strictObject({
    ...base,
    functions: z
      .array(z.strictObject({ label, expression: z.string().trim().min(1).max(192) }))
      .min(1)
      .max(4),
    parameters: z.array(parameter).max(3).optional(),
  })
  .superRefine((s, c) => {
    const names = s.parameters?.map((p) => p.name) ?? [];
    if (new Set(names).size !== names.length)
      c.addIssue({ code: 'custom', message: 'Repeated parameter name.' });
    for (const f of s.functions) {
      try {
        parseExpression(f.expression, names);
      } catch {
        c.addIssue({
          code: 'custom',
          message: 'Use explicit arithmetic, declared parameters and approved functions.',
        });
      }
    }
    if (
      names.some(
        (n) => !s.functions.some((f) => f.expression.match(/[a-zA-Z][a-zA-Z0-9_]*/g)?.includes(n)),
      )
    )
      c.addIssue({ code: 'custom', message: 'Each slider must control a function.' });
  });
export type Plot = z.infer<typeof PlotSchema>;

const id = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9_]{0,15}$/)
  .refine((n) => !['constructor', 'prototype'].includes(n));
const named = { id, label };
const line = z.strictObject({ ...named, from: pair, to: pair });
const geometry = z.strictObject({
  ...base,
  vectors: z.array(line).max(12).optional(),
  segments: z.array(line).max(12).optional(),
  points: z
    .array(z.strictObject({ ...named, at: pair }))
    .max(12)
    .optional(),
  polygons: z
    .array(z.strictObject({ ...named, vertices: z.array(pair).min(3).max(8) }))
    .max(4)
    .optional(),
  relations: z
    .array(
      z.discriminatedUnion('kind', [
        z.strictObject({ ...named, kind: z.literal('sum'), left: id, right: id }),
        z.strictObject({
          ...named,
          kind: z.literal('transform'),
          source: id,
          matrix: z.tuple([pair, pair]),
        }),
      ]),
    )
    .max(4)
    .optional(),
  scale: slider
    .refine((s) => validSlider(s) && s.min > 0 && s.max <= 10, 'Choose a positive scale up to 10.')
    .optional(),
});
type Coordinate = [number, number];
export type Shape = {
  kind: 'vector' | 'point' | 'segment' | 'polygon';
  id: string;
  label: string;
  coords: Coordinate[];
};

/** A derived vector may reference only existing, earlier vectors. Its tail is at the origin. */
export function geometryShapes(s: z.infer<typeof geometry>, scale = 1): Shape[] {
  const result: Shape[] = [];
  const deltas = new Map<string, Coordinate>();
  function vector(id: string, label: string, from: Coordinate, to: Coordinate) {
    deltas.set(id, [to[0] - from[0], to[1] - from[1]]);
    result.push({ id, label, kind: 'vector', coords: [from, to] });
  }
  const get = (id: string) => {
    const v = deltas.get(id);
    if (!v) throw Error('Missing or cyclic vector reference.');
    return v;
  };
  for (const v of s.vectors ?? []) vector(v.id, v.label, v.from, v.to);
  for (const r of s.relations ?? []) {
    let to: Coordinate;
    if (r.kind === 'sum') {
      const a = get(r.left),
        b = get(r.right);
      to = [a[0] + b[0], a[1] + b[1]];
    } else {
      const [x, y] = get(r.source),
        [[a, b], [c, d]] = r.matrix;
      to = [a * x + b * y, c * x + d * y];
    }
    vector(r.id, r.label, [0, 0], to);
  }
  for (const p of s.points ?? []) result.push({ ...p, kind: 'point', coords: [p.at] });
  for (const l of s.segments ?? []) result.push({ ...l, kind: 'segment', coords: [l.from, l.to] });
  for (const p of s.polygons ?? []) result.push({ ...p, kind: 'polygon', coords: p.vertices });
  return result.map((obj) => ({
    ...obj,
    coords: obj.coords.map(([a, b]): Coordinate => [a * scale, b * scale]),
  }));
}

export const GeometrySchema = geometry.superRefine((s, c) => {
  try {
    const shapes = geometryShapes(s, s.scale?.max);
    if (
      !shapes.length ||
      shapes.length > 12 ||
      new Set(shapes.map((x) => x.id)).size !== shapes.length ||
      shapes.some((obj) =>
        obj.coords.some((p) => p.some((n) => !Number.isFinite(n) || Math.abs(n) > 100000)),
      )
    )
      throw Error('Invalid geometry.');
  } catch {
    c.addIssue({
      code: 'custom',
      message: 'Use 1–12 unique objects, bounded coordinates and only earlier vector references.',
    });
  }
});
export type Geometry = z.infer<typeof GeometrySchema>;

export function planeValues(
  spec: Plot | Geometry,
  inputs?: Record<string, number>,
): Record<string, number> {
  if ('functions' in spec)
    return Object.fromEntries(
      (spec.parameters ?? []).map((p) => [p.name, inputs?.[p.name] ?? p.initial]),
    );
  const scale = spec.scale ? (inputs?.scale ?? spec.scale.initial) : 1;
  const values: Record<string, number> = spec.scale ? { scale } : {};
  for (const obj of geometryShapes(spec, scale)) {
    if (obj.kind === 'polygon') continue;
    const [x, y] = obj.coords.at(-1)!;
    values[obj.id + '.x'] = x;
    values[obj.id + '.y'] = y;
  }
  return values;
}

export function validatePlane(spec: Plot | Geometry, values: Record<string, number>): boolean {
  if ('functions' in spec) {
    if (spec.parameters?.some((p) => !onGrid(p, values[p.name]))) return false;
  } else if (spec.scale && !onGrid(spec.scale, values.scale)) return false;
  const actual = planeValues(spec, values);
  return (
    Object.keys(values).length === Object.keys(actual).length &&
    Object.entries(actual).every(
      ([key, n]) =>
        Object.hasOwn(values, key) &&
        Number.isFinite(values[key]) &&
        Math.abs(n - values[key]) < 1e-9,
    )
  );
}

export const plotExample: Plot = {
  title: 'Effect of a coefficient on a parabola',
  xRange: [-4, 4],
  yRange: [-8, 8],
  functions: [{ label: 'y = a x²', expression: 'a*x^2' }],
  parameters: [{ name: 'a', min: -2, max: 2, step: 0.25, initial: 1 }],
};
export const geometryExample: Geometry = {
  title: 'Vector addition',
  xRange: [-1, 7],
  yRange: [-1, 6],
  vectors: [
    { id: 'u', label: 'u', from: [0, 0], to: [2, 1] },
    { id: 'v', label: 'v', from: [2, 1], to: [5, 3] },
    { id: 'sum', label: 'u + v', from: [0, 0], to: [5, 3] },
  ],
  scale: { min: 0.5, max: 1.25, step: 0.25, initial: 1 },
};
