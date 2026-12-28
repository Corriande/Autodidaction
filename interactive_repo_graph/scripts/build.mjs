import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { posix, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import ts from 'typescript';
import release from '../data/release.mjs';
import guide from '../data/guide.mjs';
import reader from '../data/reader.mjs';
import ai from '../data/ai.mjs';
import study from '../data/study.mjs';
import subjects from '../data/garden.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const path = resolve(root, 'interactive_repo_graph/graph.json');
const git = (...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 20_000_000 });
const saved = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
const [op = '--check', target] = process.argv.slice(2);
assert(
  ['--check', '--build', '--diff', '--update'].includes(op),
  'Use --check, --build, --diff [revision] or --update revision',
);
const initial = '0e6c798ebdfe050a2b7ddc42396f7d8fe063032e';
if (op === '--update') assert(target, 'Specify the committed revision to publish');
const hash = (ref) => git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
const revision = hash(
  op === '--diff' || op === '--update' ? target || 'HEAD' : saved?.revision || initial,
);
// Publishing a different commit moves the old snapshot to the comparison side.
// Rebuilding the same revision must preserve the selected comparison pair.
const moving = op === '--diff' || (op === '--update' && revision !== saved?.revision);
const previous = (moving ? saved?.revision : saved?.previous) ?? hash(revision + '^');
const tree = (rev) =>
  Object.fromEntries(
    git('ls-tree', '-r', rev)
      .trim()
      .split('\n')
      .flatMap((line) => {
        const [info, name] = line.split('\t');
        if (
          !/^(?:(?:src|server|tests|e2e|e2e-production)\/[\w./-]+\.(?:tsx?|css)|phase2_harness\/(?:[\w-]+|harness\/build-log|chat-first-redesign\/[\w-]+)\.md|README\.md|package\.json|vite\.config\.ts)$/.test(
            name,
          )
        )
          return [];
        return [[name, info.split(' ')[2]]];
      }),
  );
const files = tree(revision),
  before = tree(previous);
const texts = new Map();
function read(file) {
  assert(files[file], 'Not a tracked source in the public inventory: ' + file);
  if (!texts.has(file)) texts.set(file, git('show', revision + ':' + file));
  return texts.get(file);
}
function inventory(file, src, all) {
  const ast = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, false);
  const symbols = [],
    imports = [];
  function add(name, item) {
    if (name)
      symbols.push({ name, line: ast.getLineAndCharacterOfPosition(item.getStart(ast)).line + 1 });
  }
  function local(spec) {
    if (!spec || !ts.isStringLiteralLike(spec) || !spec.text.startsWith('.')) return;
    const base = posix.join(posix.dirname(file), spec.text);
    const imported = ['', '.ts', '.tsx', '/index.ts', '/index.tsx']
      .map((s) => base + s)
      .find((f) => all[f]);
    if (imported && !imports.includes(imported)) imports.push(imported);
  }
  // React.lazy imports contain actual renderer dependencies, even though no
  // top-level import statement names them. Only follow literal module names.
  function dependencies(item) {
    if (ts.isImportDeclaration(item) || ts.isExportDeclaration(item)) local(item.moduleSpecifier);
    else if (ts.isCallExpression(item) && item.expression.kind === ts.SyntaxKind.ImportKeyword)
      local(item.arguments[0]);
    else if (ts.isImportTypeNode(item) && ts.isLiteralTypeNode(item.argument))
      local(item.argument.literal);
    ts.forEachChild(item, dependencies);
  }
  dependencies(ast);
  for (const item of ast.statements) {
    if (ts.isExportDeclaration(item)) {
      const clause = item.exportClause;
      if (clause && ts.isNamedExports(clause))
        for (const entry of clause.elements) add(entry.name.text, entry);
      else if (clause && ts.isNamespaceExport(clause)) add(clause.name.text, clause);
      continue;
    }
    if (!item.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (ts.isVariableStatement(item))
      for (const d of item.declarationList.declarations) add(d.name.getText(ast), item);
    else add(item.name?.text, item);
  }
  return { symbols, imports };
}
const modules = {};
for (const f in files)
  if (/^(src|server)\/.*\.tsx?$/.test(f)) modules[f] = inventory(f, read(f), files);
const nodes = [],
  edges = [],
  ids = new Map(),
  issues = [];
function n(id, parent, label, kind, summary, refs, tests, details = {}) {
  assert(/^[\w-]+$/.test(id) && !ids.has(id), 'Duplicate or invalid ID ' + id);
  assert(label && summary && kind && Array.isArray(refs) && Array.isArray(tests), id);
  const node = {
    id,
    parent,
    label,
    kind: kind.toLowerCase(),
    summary,
    status: 'verified',
    basis: 'curated',
    ...details,
    refs: [],
    tests,
  };
  ids.set(id, node);
  nodes.push(node);
  for (const test of tests) if (!files[test]) issues.push(id + ' missing test ' + test);
  for (const [file, anchor, symbol, count = 8] of refs) {
    if (!files[file]) {
      issues.push(id + ' missing file ' + file);
      continue;
    }
    assert(
      typeof anchor === 'string' &&
        anchor.trim() &&
        Number.isInteger(count) &&
        count > 0 &&
        count <= 20,
      id + ' invalid reference for ' + file,
    );
    const content = read(file),
      index = content.indexOf(anchor);
    if (index === -1) {
      issues.push(id + ' stale anchor in ' + file + ' → ' + anchor);
      continue;
    }
    if (content.indexOf(anchor, index + 1) !== -1) {
      issues.push(id + ' ambiguous anchor in ' + file + ' → ' + anchor);
      continue;
    }
    const start = content.slice(0, index).split('\n').length;
    const lines = content
      .trimEnd()
      .split('\n')
      .slice(start - 1, start - 1 + count);
    assert(symbol && lines.length && lines.length <= 20, file + ' ' + symbol);
    node.refs.push({ file, symbol, start, end: start + lines.length - 1, code: lines.join('\n') });
  }
}
function e(from, type, to, why, basis = 'observed') {
  assert(
    from && type && to && why && from !== to && ['observed', 'inferred'].includes(basis),
    JSON.stringify([from, type, to, basis]),
  );
  if (!edges.some((x) => x.from === from && x.type === type && x.to === to))
    edges.push({ from, type, to, why, basis });
}
for (const add of [guide, reader, ai, study, subjects, release]) add(n, e);
for (const node of nodes) {
  const { id, parent, status, kind } = node;
  if (
    parent &&
    !(
      parent === 'desktop' &&
      ['journey', 'historical', 'principle', 'question', 'release'].includes(kind)
    )
  )
    e(parent, 'contains', id, 'Grouped here by architectural responsibility.', 'inferred');
  const linked = [
    ...(node.featured || []),
    ...(node.targets || []),
    ...(node.requires || []),
    ...(node.steps || []).map((s) => s[0]),
  ];
  for (const key of [...(node.reuse || []), ...(node.impact || []).flat()])
    assert(node.targets.includes(key), id + ' undeclared impact ' + key);
  for (const key of linked) assert(ids.has(key), id + ' unknown target ' + key);
  const seen = new Set([id]);
  let p = parent;
  while (p) {
    assert(ids.has(p) && !seen.has(p), id + ' invalid parent ' + p);
    seen.add(p);
    p = ids.get(p).parent;
  }
  // A schema named "proposal" exists in Desktop. Only the proposal *kind*
  // denotes a hypothetical feature. The optional subject layer is a separate grouping.
  assert((kind === 'proposal') === (status === 'proposed'), id + ' inconsistent proposal status');
  if (parent === 'garden')
    assert(node.phase && node.requires && node.targets, id + ' missing navigation metadata');
  if (id.startsWith('gg-')) assert(seen.has('garden'), id + ' outside the Garden branch');
  if (status === 'proposed') {
    assert(
      node.basis === 'inferred' && node.targets?.length,
      id + ' needs inferred impact targets',
    );
    for (const t of node.targets)
      assert(ids.get(t).status !== 'proposed', id + ' impact target must exist in Desktop');
    for (const r of node.requires || [])
      assert(ids.get(r).status === 'proposed', id + ' invalid proposal prerequisite');
  }
  if (node.requires)
    for (const r of node.requires)
      assert(ids.get(r).phase < node.phase, id + ' prerequisites out of order');
  assert(
    [
      'verified',
      'unverified',
      'partial',
      'historical',
      'question',
      'principle',
      'proposed',
    ].includes(status),
    id + ' ' + status,
  );
  if (!node.refs.length && !['question', 'proposal', 'journey'].includes(kind))
    issues.push(id + ' missing evidence');
}
for (const edge of edges) {
  assert(ids.has(edge.from) && ids.has(edge.to), 'Broken edge ' + JSON.stringify(edge));
  if ([edge.from, edge.to].some((id) => ids.get(id).status === 'proposed'))
    assert(
      edge.basis === 'inferred',
      'A proposal cannot have observed dependencies: ' + JSON.stringify(edge),
    );
}
for (const node of nodes.filter((x) => ['question', 'journey', 'proposal'].includes(x.kind))) {
  // Planning and experiential summaries point to real sites of impact, never synthetic implementations.
  const links = node.targets || node.steps.map((x) => x[0]);
  const targets = [...new Set(links)].map((id) => ids.get(id));
  node.refs = targets.flatMap((t) => (t.refs.length ? [{ ...t.refs[0], via: t.id }] : []));
  node.tests = [...new Set(targets.flatMap((t) => t.tests).concat(node.tests))];
  if (!node.refs.length) issues.push(node.id + ' missing related evidence');
}
const changes = [];
function byFile(list) {
  const index = new Map();
  for (const { id, refs, tests } of list) {
    for (const file of new Set([...refs.map((r) => r.file), ...tests])) {
      if (!index.has(file)) index.set(file, []);
      index.get(file).push(id);
    }
  }
  return index;
}
const currentImpact = byFile(nodes);
// A symbol can move to another file while keeping its concept ID. Preserve
// previous-side ownership separately so --check reproduces an earlier --update.
// Removed IDs remain historical data and never become clickable current links.
const priorImpact = saved?.revision === previous ? byFile(saved.nodes) : new Map();
if (saved?.revision === revision && saved.previous === previous) {
  for (const row of saved.changes)
    if (row.previousNodes) priorImpact.set(row.file, row.previousNodes);
}
for (const f of [...new Set([...Object.keys(before), ...Object.keys(files)])].sort()) {
  if (before[f] === files[f]) continue;
  const prior =
    before[f] && /^(src|server)\/.*\.tsx?$/.test(f)
      ? inventory(f, git('show', previous + ':' + f), before).symbols.map((s) => s.name)
      : [];
  const now = modules[f]?.symbols.map((s) => s.name) || [];
  const previousNodes = priorImpact.get(f) ?? [];
  const currentNodes = new Set(currentImpact.get(f));
  for (const id of previousNodes) if (ids.has(id)) currentNodes.add(id);
  changes.push({
    file: f,
    type: !files[f] ? 'removed' : !before[f] ? 'added' : 'modified',
    added: now.filter((k) => !prior.includes(k)),
    removed: prior.filter((k) => !now.includes(k)),
    nodes: [...currentNodes],
    ...(previousNodes.length ? { previousNodes } : {}),
  });
}
if (op === '--diff') {
  console.log(JSON.stringify({ previous, revision, changes, stale: issues }, null, 2));
  if (issues.length) process.exitCode = 1;
} else {
  assert(!issues.length, issues.join('\n'));
  const graph = {
    version: 1,
    repository: 'Corriande/Autodidaction',
    baseline:
      revision === initial ? 'chat_first_exp' : git('name-rev', '--name-only', revision).trim(),
    revision,
    previous,
    nodes,
    edges,
    modules,
    changes,
  };
  if (saved?.revision === revision) graph.baseline = saved.baseline;
  const result = JSON.stringify(graph, null, 2) + '\n';
  assert(
    !/(?:sk-[a-zA-Z0-9_-]{25,}|gh[pousr]_[\w]{25,}|-----BEGIN [\w ]*PRIVATE KEY|AIza[\w-]{35}|\/Users\/[^/]+\/|data:image\/\w+;base64,[\w+/]{40})/.test(
      result,
    ),
    'Check sensitive strings before publishing',
  );
  if (op === '--check')
    assert(
      readFileSync(path, 'utf8') === result,
      'Snapshot drift. Review changes and run --build.',
    );
  else writeFileSync(path, result);
  console.log(
    revision,
    nodes.length +
      ' entities, ' +
      edges.length +
      ' relations, ' +
      Object.keys(modules).length +
      ' modules, ' +
      nodes.reduce((a, n) => a + n.refs.length, 0) +
      ' source links',
  );
}
