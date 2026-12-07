import {
  SourceMapSchema,
  VERSION,
  type BookMetadata,
  type BundleState,
  type IndexEntry,
  type SourceMap,
  type TOCNode,
} from '../domain';
import type { PdfReader } from '../reader/PdfReader';

export const normalizeIndexTerm = (value: string): string =>
  value.normalize('NFKC').trim().toLowerCase();
export const getSourceMap = (state: BundleState): SourceMap => state.sourceMap;

/** Prepared structure is attached only after its book identity and page ranges agree. */
export function attachPreparedSourceMap(input: unknown, book: BookMetadata): SourceMap {
  const map = SourceMapSchema.parse(input);
  if (map.pageCount !== book.pageCount)
    throw new Error('Source Map page count does not match this textbook.');
  if (
    map.bookId !== book.id &&
    normalizeIndexTerm(map.metadata.title) !== normalizeIndexTerm(book.title)
  ) {
    throw new Error('Source Map belongs to a different textbook.');
  }
  if (
    map.metadata.author &&
    book.author &&
    normalizeIndexTerm(map.metadata.author) !== normalizeIndexTerm(book.author)
  ) {
    throw new Error('Source Map author does not match this textbook.');
  }
  return SourceMapSchema.parse({ ...map, bookId: book.id });
}

function allIndexEntries(entries: IndexEntry[]): IndexEntry[] {
  return entries.flatMap((entry) => [entry, ...allIndexEntries(entry.subentries ?? [])]);
}
export function lookupIndexTerm(
  map: SourceMap,
  query: string,
  mode: 'exact' | 'partial' = 'partial',
): IndexEntry[] {
  const normalized = normalizeIndexTerm(query);
  if (!normalized) return [];
  const rank = (entry: IndexEntry) => {
    const term = normalizeIndexTerm(entry.term);
    return term === normalized ? 0 : term.startsWith(normalized) ? 1 : 2;
  };
  return allIndexEntries(map.index)
    .filter((entry) =>
      mode === 'exact'
        ? normalizeIndexTerm(entry.term) === normalized
        : normalizeIndexTerm(entry.term).includes(normalized),
    )
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        normalizeIndexTerm(a.term).localeCompare(normalizeIndexTerm(b.term)) ||
        a.id.localeCompare(b.id),
    );
}

export function getPagesForIndexTerm(
  map: SourceMap,
  term: string,
  mode: 'exact' | 'partial' = 'exact',
): number[] {
  return [...new Set(lookupIndexTerm(map, term, mode).flatMap((entry) => entry.pages))].sort(
    (a, b) => a - b,
  );
}

export function getTOCNode(map: SourceMap, id: string): TOCNode | undefined {
  const find = (nodes: TOCNode[]): TOCNode | undefined => {
    for (const node of nodes) {
      if (node.id === id) return node;
      const child = find(node.children);
      if (child) return child;
    }
    return undefined;
  };
  return find(map.toc);
}

export function getSectionForPage(map: SourceMap, page: number): TOCNode | undefined {
  if (!Number.isInteger(page) || page < 1 || page > map.pageCount) return undefined;
  const matching: { node: TOCNode; depth: number }[] = [];
  const visit = (nodes: TOCNode[], depth: number) => {
    for (const node of nodes)
      if (page >= node.pageStart && page <= node.pageEnd) {
        matching.push({ node, depth });
        visit(node.children, depth + 1);
      }
  };
  visit(map.toc, 0);
  matching.sort(
    (a, b) =>
      b.depth - a.depth || a.node.pageEnd - a.node.pageStart - (b.node.pageEnd - b.node.pageStart),
  );
  return matching[0]?.node;
}

export function getTOCNeighborhood(map: SourceMap, page: number): TOCNode[] {
  const section = getSectionForPage(map, page);
  if (!section) return [];
  const find = (nodes: TOCNode[], parent?: TOCNode): TOCNode[] | undefined => {
    const index = nodes.findIndex((node) => node.id === section.id);
    if (index >= 0)
      return [...(parent ? [parent] : []), ...nodes.slice(Math.max(0, index - 1), index + 2)];
    for (const node of nodes) {
      const neighborhood = find(node.children, node);
      if (neighborhood) return neighborhood;
    }
    return undefined;
  };
  // Strip descendant trees: nearby source structure should stay lightweight in tutor context.
  return (find(map.toc) ?? []).map((node) => ({ ...node, children: [] }));
}

interface OutlineEntry {
  title: string;
  dest: string | unknown[] | null;
  items: OutlineEntry[];
}
interface LocatedEntry {
  id: string;
  title: string;
  pageStart: number;
  children: LocatedEntry[];
}

/** Read PDF navigation metadata only; never render or extract every page to infer structure. */
export async function fromEmbeddedOutline(reader: PdfReader): Promise<SourceMap | undefined> {
  const outline = (await reader.doc.getOutline()) as OutlineEntry[] | null;
  if (!outline?.length) return undefined;
  const resolvePage = async (destination: OutlineEntry['dest']): Promise<number | undefined> => {
    try {
      const explicit =
        typeof destination === 'string'
          ? await reader.doc.getDestination(destination)
          : destination;
      if (!explicit?.length) return undefined;
      const ref = explicit[0];
      const index =
        typeof ref === 'number'
          ? ref
          : ref && typeof ref === 'object' && 'num' in ref && 'gen' in ref
            ? await reader.doc.getPageIndex(ref as { num: number; gen: number })
            : undefined;
      return index !== undefined &&
        Number.isInteger(index) &&
        index >= 0 &&
        index < reader.book.pageCount
        ? index + 1
        : undefined;
    } catch {
      return undefined;
    } // Ignore external or broken destinations without losing valid siblings.
  };
  const locate = async (entries: OutlineEntry[], prefix = 'outline'): Promise<LocatedEntry[]> => {
    const located: LocatedEntry[] = [];
    for (const [index, entry] of entries.entries()) {
      const id = `${prefix}-${index + 1}`,
        children = await locate(entry.items ?? [], id);
      const pageStart = await resolvePage(entry.dest);
      if (pageStart !== undefined)
        located.push({ id, title: entry.title.trim() || `Page ${pageStart}`, pageStart, children });
      else located.push(...children);
    }
    return located.sort((a, b) => a.pageStart - b.pageStart);
  };
  const located = await locate(outline);
  if (!located.length) return undefined;
  const bound = (entries: LocatedEntry[], start: number, end: number): TOCNode[] => {
    const valid = entries.filter((entry) => entry.pageStart >= start && entry.pageStart <= end);
    return valid.map((entry, index) => {
      const pageEnd = Math.max(
        entry.pageStart,
        Math.min(end, (valid[index + 1]?.pageStart ?? end + 1) - 1),
      );
      return {
        id: entry.id,
        title: entry.title,
        pageStart: entry.pageStart,
        pageEnd,
        children: bound(entry.children, entry.pageStart, pageEnd),
      };
    });
  };
  return SourceMapSchema.parse({
    schemaVersion: VERSION,
    bookId: reader.book.id,
    provenance: 'embedded-outline',
    metadata: { title: reader.book.title, author: reader.book.author },
    pageCount: reader.book.pageCount,
    toc: bound(located, 1, reader.book.pageCount),
    index: [],
  });
}
