import { sha256 } from '../reader/hash';
import {
  newSubject,
  SubjectSchema,
  readable,
  allowed,
  current,
  canonical,
  type Subject,
} from './model';

// The projection is a separate lineage. Re-exporting the same bank can be
// replayed, but importing a divergent revision requires explicit forking.
export async function bankCopy(s: Subject, examples: string[]) {
  const digest = await sha256(new TextEncoder().encode('bank-v1/' + s.id));
  const copy = newSubject('Vocabulary · ' + s.name.slice(0, 240));
  copy.id = [
    digest.slice(0, 8),
    digest.slice(8, 12),
    '8' + digest.slice(13, 16),
    'a' + digest.slice(17, 20),
    digest.slice(20, 32),
  ].join('-');
  const keys = new Set(s.lexicon.map((e) => e.concept));
  const byID = new Map(s.concepts.map((c) => [c.id, c]));
  for (const key of keys) {
    const parent = byID.get(key)?.mergedInto;
    if (parent) keys.add(parent);
  }
  copy.lexicon = structuredClone(s.lexicon);
  copy.concepts = s.concepts.filter((c) => keys.has(c.id)).map((c) => ({ ...c, anchors: [] }));
  const sources = new Map(s.sources.map((t) => [t.id, t]));
  copy.occurrences = s.occurrences.filter(
    (o) => allowed(s, o.anchor) || sources.get(o.anchor.source)?.omitted,
  );
  const needed = new Set(copy.occurrences.map((o) => o.anchor.source));
  copy.sources = s.sources
    .filter((t) => needed.has(t.id))
    .map(({ id, version, kind, pages }) => ({
      id,
      title: 'Origin omitted',
      kind,
      pages,
      version,
      enabled: false,
      removed: true,
      omitted: true,
    }));
  for (const id of new Set(examples)) {
    const n = s.notes.find((n) => n.id === id);
    if (!n || n.kind !== 'sentence' || !readable(s, n))
      throw Error('An example is no longer available.');
    const links = [n.concept, ...(n.links ?? [])].filter((k): k is string => !!k && keys.has(k));
    copy.notes.push({
      id,
      text: current(n),
      kind: 'sentence',
      concept: links[0],
      links: links.slice(1),
      enabled: true,
      corrections: [],
      origin: 'Learner-selected excerpt · origin omitted',
    });
  }
  // Keep only vocabulary-specific plans independent of attempt and source history.
  copy.reviews = s.reviews.filter(
    (r) => !r.attempt && keys.has(r.concept) && keys.has(canonical(s, r.concept)),
  );
  return SubjectSchema.parse(copy);
}
