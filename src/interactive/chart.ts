import { z } from 'zod';

export const chartLimits = { rows: 500, series: 8, categories: 30, bytes: 48 * 1024 } as const;
export const illustrative = 'Illustrative generated data, not textbook measurements' as const;
const label = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .refine(
      (s) => !/[<>\p{Cc}]|(?:https?|ftp|data|javascript|file):|www\.|\/\//iu.test(s),
      'Use plain text without URLs.',
    );
const field = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9_]{0,31}$/)
  .refine((s) => !Object.hasOwn(Object.prototype, s) && s !== 'prototype', 'Invalid field name.');
const axis = z.strictObject({
  field,
  type: z.enum(['quantitative', 'nominal']),
  label: label(80),
  unit: label(30).optional(),
});
const numeric = z.number().min(-1e9).max(1e9);
const row = z.record(field, z.union([numeric, label(64)]));

export const ChartSchema = z
  .strictObject({
    chartType: z.enum(['bar', 'line', 'scatter']),
    title: label(140),
    description: label(360).optional(),
    x: axis,
    y: axis.extend({ type: z.literal('quantitative') }),
    series: field.optional(),
    data: z.array(row).min(1).max(chartLimits.rows),
    provenance: z
      .enum([illustrative, 'Learner-supplied data', 'Textbook transcription'])
      .default(illustrative),
  })
  .superRefine((v, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
    const keys = [v.x.field, v.y.field, ...(v.series ? [v.series] : [])];
    const bar = v.chartType === 'bar';
    if (new Set(keys).size !== keys.length || (v.x.type === 'nominal') !== bar || (bar && v.x.unit))
      return issue(
        'Choose distinct fields. Use a category for bars and numeric axes for lines or points.',
      );
    if (new TextEncoder().encode(JSON.stringify(v)).byteLength > chartLimits.bytes)
      return issue('The chart exceeds the inline data size limit.');
    const categories = new Set<string>(),
      groups = new Map<string, Set<string | number>>();
    for (const r of v.data) {
      const x = r[v.x.field],
        y = r[v.y.field],
        group = v.series ? r[v.series] : '';
      if (
        Object.keys(r).length !== keys.length ||
        !keys.every((k) => Object.hasOwn(r, k)) ||
        typeof y !== 'number' ||
        typeof x !== (bar ? 'string' : 'number') ||
        typeof group !== 'string'
      )
        return issue('Each row must match the named axes and optional series.');
      if (typeof x === 'string') categories.add(x);
      const values = groups.get(group) ?? new Set<string | number>();
      if (v.chartType !== 'scatter' && values.has(x))
        return issue('Provide one value for each category or position per series.');
      values.add(x);
      groups.set(group, values);
    }
    if (groups.size > chartLimits.series || categories.size > chartLimits.categories)
      return issue('Too many categories or series.');
    if (v.chartType === 'line' && [...groups.values()].some((values) => values.size < 2))
      issue('Each line needs at least two observations.');
  });
export type Chart = z.infer<typeof ChartSchema>;

export function validateChart(spec: Chart, values: Record<string, number>) {
  return (
    Object.keys(values).length === 1 &&
    Object.hasOwn(values, 'row') &&
    Number.isInteger(values.row) &&
    values.row >= 0 &&
    values.row < spec.data.length
  );
}

export function chartExample(kind: Chart['chartType']): Chart {
  const bar = kind === 'bar',
    line = kind === 'line';
  return ChartSchema.parse({
    chartType: kind,
    title: bar ? 'Counts by category' : line ? 'Change over time' : 'Paired observations',
    x: {
      field: 'x',
      type: bar ? 'nominal' : 'quantitative',
      label: bar ? 'Category' : line ? 'Time' : 'x',
      ...(line ? { unit: 's' } : {}),
    },
    y: {
      field: 'y',
      type: 'quantitative',
      label: bar ? 'Count' : line ? 'Distance' : 'y',
      ...(line ? { unit: 'm' } : {}),
    },
    ...(line ? { series: 'group' } : {}),
    data: bar
      ? [
          { x: 'A', y: 3 },
          { x: 'B', y: 7 },
          { x: 'C', y: 5 },
        ]
      : line
        ? [
            { x: 0, y: 0, group: 'A' },
            { x: 1, y: 1, group: 'A' },
            { x: 3, y: 4, group: 'A' },
            { x: 0, y: 0, group: 'B' },
            { x: 1, y: 2, group: 'B' },
            { x: 3, y: 6, group: 'B' },
          ]
        : [
            { x: 1, y: 2.1 },
            { x: 2, y: 3.9 },
            { x: 3, y: 6.2 },
            { x: 4, y: 7.8 },
          ],
    provenance: illustrative,
  });
}
