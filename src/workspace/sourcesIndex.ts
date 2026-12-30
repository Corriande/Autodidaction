import { WorkingRepository } from '../persistence/WorkingRepository';
import { listSubjects } from '../subjects/store';
import type { BundleData } from '../domain';
import type { Subject } from '../subjects/model';

export type Material = {
  version: string;
  title: string;
  kind: 'pdf' | 'text';
  bookId?: string;
  memberships: { subject: string; source: string }[];
};
export function catalog(books: BundleData[], subjects: Subject[]) {
  const rows = new Map<string, Material>();
  for (const {
    state: { book },
  } of books)
    rows.set(book.sha256, {
      version: book.sha256,
      title: book.title,
      kind: 'pdf',
      bookId: book.id,
      memberships: [],
    });
  for (const s of subjects)
    for (const t of s.sources) {
      if (t.removed || !t.enabled) continue;
      const m: Material = rows.get(t.version) ?? {
        version: t.version,
        title: t.title,
        kind: t.kind,
        memberships: [],
      };
      m.memberships.push({ subject: s.id, source: t.id });
      rows.set(t.version, m);
    }
  return [...rows.values()];
}
export async function libraryIndex() {
  const repo = new WorkingRepository();
  const subjects = await listSubjects();
  const books: BundleData[] = [];
  for (const meta of await repo.listBooks()) {
    const data = await repo.load(meta.id);
    if (!data) throw Error('Library changed. Try again.');
    books.push(data);
  }
  return {
    subjects,
    books: books.map((b) => b.state),
    records: books,
    materials: catalog(books, subjects),
  };
}
