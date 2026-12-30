// Data-only parser. Never evaluate recorded inputs or follow supplied paths.
const enums = {
  action:
    'lookup proposal refusal approval write invalidation local retry dispatch tool cancel failure response',
  surface: 'home chat sources knowledge refresh settings practice',
  reason: 'scope stale missing budget consent',
  route: 'chatgpt openai claude gemini compatible mock nlp ocr vision search',
};
const numeric = ['eligible', 'excluded', 'order', 'time', 'inputTokens', 'outputTokens'];
const ids = ['activity', 'operation', 'dispatch', 'trace'];
function valid(k, v) {
  if (Object.hasOwn(enums, k)) return enums[k].split(' ').includes(v);
  if (numeric.includes(k)) return Number.isSafeInteger(v) && v >= 0;
  if (ids.includes(k))
    return typeof v === 'string' && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(v);
  if (k === 'ids')
    return (
      Array.isArray(v) &&
      v.length <= 24 &&
      v.every((i) => typeof i === 'string' && /^P(0[1-9]|1\d|2[0-4])$/.test(i))
    );
  return k === 'version' && typeof v === 'string' && /^[a-f\d.-]{1,40}$/i.test(v);
}
export function readTrace(raw) {
  if (raw.length > 700000) throw Error('Trace too large');
  const events = JSON.parse(raw);
  if (!Array.isArray(events) || !events.length || events.length > 400)
    throw Error('Invalid event count');
  let order = -1;
  for (const event of events) {
    if (
      !event ||
      typeof event !== 'object' ||
      !['surface', 'action', 'order', 'time', 'trace'].every((k) => Object.hasOwn(event, k)) ||
      Object.entries(event).some(([k, v]) => !valid(k, v)) ||
      event.order <= order
    )
      throw Error('Invalid event');
    order = event.order;
  }
  return events;
}
