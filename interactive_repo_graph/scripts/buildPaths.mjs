import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { views, stories, entries, checks } from '../data/pathways.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const path = resolve(root, 'interactive_repo_graph/paths.json');
const prior = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
const [mode = '--check', arg] = process.argv.slice(2);
assert(['--check', '--update', '--working', '--probe', '--diff', '--build'].includes(mode));
const git = (...a) =>
  execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 10_000_000 });
const work =
  mode === '--working' ||
  (mode !== '--update' && mode !== '--diff' && prior?.revision.startsWith('working'));
const target = work
  ? ''
  : git(
      'rev-parse',
      '--verify',
      '--end-of-options',
      (arg || (mode === '--diff' ? 'HEAD' : prior?.revision || 'HEAD')) + '^{commit}',
    ).trim();
const seen = new Map();
function read(path) {
  assert(
    /^(src|tests|server|e2e)\/[a-zA-Z0-9/.\-_]+\.(?:tsx?|json)$/.test(path) && !path.includes('..'),
    path,
  );
  if (!seen.has(path))
    seen.set(
      path,
      work ? readFileSync(resolve(root, path), 'utf8') : git('show', target + ':' + path),
    );
  return seen.get(path);
}
const store = {};
function ref(spec) {
  if (store[spec]) return spec;
  const [short, symbol] = spec.split(':');
  const base = short.replace(/^w\//, 'src/workspace/').replace(/^s\//, 'src/subjects/');
  const file = base + (/^src\/(workspace|subjects)\/[A-Z]/.test(base) ? '.tsx' : '.ts');
  const source = read(file);
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const nodes = tree.statements.flatMap((n) =>
    ts.isVariableStatement(n) ? [...n.declarationList.declarations] : [n],
  );
  const matches = nodes.filter((n) => n.name?.getText() === symbol);
  assert(matches.length === 1, 'Unresolved or ambiguous symbol ' + spec);
  const decl = matches[0];
  const line = tree.getLineAndCharacterOfPosition(decl.getStart()).line + 1;
  const item = { file, symbol, line };
  store[spec] = item;
  return spec;
}
function strings(source, symbol, width) {
  const s = ts.createSourceFile('input.tsx', source, ts.ScriptTarget.Latest, true);
  const v = s.statements
    .filter(ts.isVariableStatement)
    .flatMap((n) => [...n.declarationList.declarations])
    .find((n) => n.name.getText() === symbol);
  assert(v, 'Missing registry ' + symbol);
  const value = v.initializer;
  const literal = ts.isAsExpression(value) ? value.expression : value;
  const values = (row) => {
    assert(ts.isArrayLiteralExpression(row));
    return row.elements.slice(0, width).map((x) => {
      assert(ts.isStringLiteral(x));
      return x.text;
    });
  };
  if (ts.isArrayLiteralExpression(literal)) return literal.elements.map(values);
  assert(ts.isObjectLiteralExpression(literal));
  return Object.fromEntries(
    literal.properties.map((n) => [n.name.getText(), values(n.initializer)]),
  );
}
const prompts = JSON.parse(read('src/workspace/promptSeed.json')).modules;
const bindings = strings(read('src/workspace/promptRegistry.ts'), 'index');
const actions = strings(read('src/workspace/actions.ts'), 'tools');
const surfaces = strings(read('src/workspace/Workspace.tsx'), 'links', 2);
const ids = new Set(),
  nodes = [],
  edges = [];
const item = (
  id,
  name,
  source,
  test,
  experience,
  knowledge,
  intelligence,
  recovery,
  modules = [],
  extra = {},
) => {
  assert(id && !ids.has(id), 'Duplicate key ' + id);
  ids.add(id);
  const file = checks[test];
  assert(file && /\b(?:it|test)\s*[.(]/.test(read(file)), 'Missing check ' + file);
  nodes.push({
    id,
    name,
    ref: ref(source),
    test: file,
    experience,
    knowledge,
    intelligence,
    recovery,
    modules,
    status: 'Implemented',
    ...extra,
  });
};
if (mode === '--probe') {
  assert.throws(() => ref('w/chatModel:retiredDeclaration'), /Unresolved/);
  console.log('Unresolved symbol rejected');
}
for (const [id, name, source, test, , x, k, i, r, m] of entries)
  item(id, name, source, test, x, k, i, r, m ? m.split(' ') : []);
const routes = {
  Prepare: 'prepare',
  Cards: 'card',
  Review: 'review',
  Bank: 'compare',
  Concepts: 'diagram',
  Evidence: 'attempt',
  Goals: 'home',
  Notes: 'correction',
  Generate: 'card',
  Sources: 'source',
  Plan: 'home',
  Problem: 'question',
  Discuss: 'ask',
};
function assertComplete(rows, routes) {
  assert.deepEqual(
    rows.map((r) => r[0]).sort(),
    Object.keys(routes).sort(),
    'Missing or duplicate primary route',
  );
}
assertComplete(actions, routes);
const destinationsBySurface = {
  home: 'home',
  chats: 'ask',
  sources: 'connect',
  reader: 'openPdf',
  subjects: 'prepare',
  knowledge: 'compare',
  practice: 'typing',
  review: 'review',
  state: 'inspect',
  refresh: 'refresh',
  settings: 'policy',
};
assertComplete(surfaces, destinationsBySurface);
for (const [tab, name] of surfaces) {
  const target = destinationsBySurface[tab];
  const ref = nodes.find((n) => n.id === target);
  item(
    'surface.' + tab,
    name,
    'w/Workspace:links',
    'send',
    'From the main navigation choose ' + name + '. ' + ref.experience,
    ref.knowledge,
    ref.intelligence,
    ref.recovery,
    [],
    { target },
  );
}
for (const [tab, name, id] of actions) {
  assert(routes[tab], 'Unlinked action ' + tab);
  item(
    'action.' + id,
    name,
    'w/actions:resolve',
    'teach',
    'Open ' + name + ' from a subject’s All tools. Pins affect placement, not access.',
    'The destination belongs to the chosen subject. Opening it does not grade or approve work.',
    'Local resolution checks the current subject before navigating.',
    'Return to Home or open Sources if the material needs reconnecting.',
    [],
    { target: routes[tab], action: id },
  );
}
const destinations = {
  P03: 'scope',
  P07: 'ask',
  P08: 'policy',
  P09: 'home',
  P10: 'ask',
  P11: 'source',
  P12: 'diagram',
  P16: 'home',
  P24: 'refresh',
};
for (const p of prompts) {
  const [op, scope, validation] = bindings[p.id] || [];
  const target = nodes.find((n) => n.modules.includes(p.id))?.id || destinations[p.id];
  assert(
    ['Hybrid', 'Functional', 'Pedagogical'].includes(p.classification) &&
      op &&
      scope &&
      validation &&
      target &&
      ids.has(target),
    'Missing module mapping ' + p.id,
  );
  item(
    p.id,
    p.id + ' · ' + p.name,
    'w/promptRegistry:registry',
    'engine',
    p.trigger,
    p.result,
    p.classification +
      ' · ' +
      op +
      '. Allowed inputs include ' +
      scope +
      '. Validation uses ' +
      validation +
      '.',
    'Unavailable or invalid output stays outside accepted learning. Inspect the route before retrying.',
    [],
    { target, editable: !!p.teaching, category: p.classification, validation, scope },
  );
}
assert(prompts.length === 24 && Object.keys(bindings).length === 24);
const field = read('src/workspace/promptRegistry.ts');
const versions = Object.fromEntries(
  ['defaultVersion', 'operationsVersion'].map((k) => {
    const v = field.match(new RegExp('const ' + k + '\\s*=\\s*(\\d+)'));
    assert(v, k);
    return [k, Number(v[1])];
  }),
);
const supported = [
  'opens',
  'requires',
  'reads',
  'excludes',
  'proposes',
  'authorizes',
  'writes',
  'invalidates',
  'resumes',
  'verifies',
];
const edge = (from, relation, to, story) => {
  assert(
    ids.has(from) && ids.has(to) && supported.includes(relation),
    'Invalid edge ' + [from, relation, to],
  );
  edges.push({ from, to, relation, story });
};
if (mode === '--probe') {
  assert.throws(() => assertComplete(actions.slice(1), routes), /Missing or duplicate/);
  assert.throws(() => item('home'), /Duplicate key/);
  assert.throws(() => edge('home', 'opens', 'missing'), /Invalid edge/);
  assert.throws(() => edge('home', 'unknown', 'ask'), /Invalid edge/);
  console.log('Missing route, duplicate key, dangling target and unsupported relation rejected');
}
for (const [key, s] of Object.entries(stories)) {
  assert(s.steps.length === new Set(s.steps).size && s.steps.every((x) => ids.has(x)));
  for (let i = 1; i < s.steps.length; i++) {
    const to = s.steps[i];
    edge(s.steps[i - 1], entries.find((e) => e[0] === to)[4], to, key);
  }
}
for (const n of nodes) {
  for (const p of n.modules) edge(n.id, 'requires', p);
  if (n.target) edge(n.id, 'opens', n.target);
}
const extra = {
  dispatch: 'w/meter:recordUsage',
  lookup: 'w/chatContext:projectChat',
  proposal: 'w/refresh:interpret',
  refusal: 'w/meter:traceEvent',
  approval: 's/preparation:approveBatch',
  write: 's/store:saveSubject',
  retry: 'w/refresh:execute',
  invalidation: 'w/refresh:confirmed',
  tool: 'server/provider:runTutorLoop',
  local: 'w/actions:resolve',
  response: 'w/prompts:runPrompt',
  cancel: 'w/refresh:cancel',
  failure: 'w/prompts:runPrompt',
};
Object.values(extra).forEach(ref);
for (const key of [
  'w/Workspace:Workspace',
  'w/Workspace:launch',
  'w/Workspace:SubjectTile',
  'w/chatTutor:tutorTurn',
  'w/learning:plan',
  'w/learning:setup',
  'w/learning:interview',
  'w/learning:profile',
  'w/learning:discovery',
  'w/learning:suggestLink',
  'w/promptPreferences:promptRevision',
  'w/refresh:analyzeScope',
  'w/sources:activate',
  'w/sources:exportLibrary',
  'w/chatModel:removeThread',
  'w/PromptSettings:TracePanel',
])
  ref(key);
const digest = createHash('sha256');
for (const [file, content] of [...seen].sort(([a], [b]) => a.localeCompare(b)))
  digest.update(file).update(content);
const signature = digest.digest('hex');
const revision = target || 'working-' + signature.slice(0, 14);
for (const n of nodes) {
  n.children = edges
    .filter((e) => e.from === n.id)
    .map((e) => e.to)
    .filter((v, i, x) => x.indexOf(v) === i);
  n.paths = Object.keys(stories).filter((k) => stories[k].steps.includes(n.target || n.id));
  assert(n.paths.length, 'Unreachable step ' + n.id);
}
const output =
  JSON.stringify(
    { revision, signature, views, stories, nodes, edges, refs: store, events: extra, versions },
    null,
    2,
  ) + '\n';
console.log(
  revision,
  nodes.length + ' records',
  Object.keys(store).length + ' symbols',
  surfaces.length + ' surfaces',
  actions.length + ' actions',
  prompts.length + ' modules',
  edges.length + ' typed edges',
);
if (mode === '--check')
  assert(output === readFileSync(path, 'utf8'), 'Paths changed. Rebuild the reviewed candidate.');
else if (mode === '--diff')
  console.log('Reference inputs changed:', signature !== prior?.signature);
else if (mode !== '--probe') writeFileSync(path, output);
