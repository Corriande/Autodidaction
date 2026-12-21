/** Arithmetic only, explicit multiplication. ^ is right associative and binds tighter
 * than a leading sign. Angles are radians, log and ln are natural logs. */
const operations = new Map<string, (n: number) => number>([
  ['sin', Math.sin],
  ['cos', Math.cos],
  ['tan', Math.tan],
  ['sqrt', Math.sqrt],
  ['abs', Math.abs],
  ['exp', Math.exp],
  ['log', Math.log],
  ['ln', Math.log],
  ['log10', Math.log10],
  ['asin', Math.asin],
  ['acos', Math.acos],
  ['atan', Math.atan],
]);
const constants = new Map([
  ['pi', Math.PI],
  ['e', Math.E],
]);
export const parameterName = (name: string) =>
  /^[a-zA-Z][a-zA-Z0-9_]{0,15}$/.test(name) &&
  !['x', 'prototype'].includes(name) &&
  !Object.hasOwn(Object.prototype, name) &&
  !operations.has(name) &&
  !constants.has(name);
type Node =
  | { kind: 'literal'; value: number }
  | { kind: 'variable'; name: string }
  | { kind: 'call'; name: string; child: Node }
  | { kind: 'binary'; op: string; left: Node; right: Node };

export const SAMPLES = 640;

export function parseExpression(input: string, parameters: string[] = []): Node {
  if (input.length > 192 || !parameters.every(parameterName) || parameters.length > 3)
    throw Error('Invalid expression or parameters.');
  const tokens =
    input.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z][a-zA-Z0-9_]*|[^\s]/g) ?? [];
  if (!tokens.length || tokens.length > 80) throw Error('Expression exceeds the token budget.');
  let i = 0,
    powers = 0;
  function group(depth: number) {
    if (tokens[i++] !== '(') throw Error('Expected an opening parenthesis.');
    const value = parse(0, depth + 1);
    if (tokens[i++] !== ')') throw Error('Expected a closing parenthesis.');
    return value;
  }
  function parse(precedence: number, depth: number): Node {
    if (depth > 16) throw Error('Expression is nested too deeply.');
    const token = tokens[i++];
    let left: Node;
    if (token === '(') {
      i--;
      left = group(depth);
    } else if (token === '-' || token === '+') {
      left = { kind: 'call', name: token, child: parse(3, depth + 1) };
    } else if (token === 'x' || parameters.includes(token))
      left = { kind: 'variable', name: token };
    else if (constants.has(token)) left = { kind: 'literal', value: constants.get(token)! };
    else if (operations.has(token)) left = { kind: 'call', name: token, child: group(depth) };
    else if (/^[\d.]/.test(token) && Number.isFinite(Number(token)) && Number(token) <= 1e6)
      left = { kind: 'literal', value: Number(token) };
    else throw Error('Unknown symbol or invalid numeric literal.');
    while (i < tokens.length) {
      const op = tokens[i],
        rank = op === '+' || op === '-' ? 1 : op === '*' || op === '/' ? 2 : op === '^' ? 3 : -1;
      if (rank < precedence) break;
      i++;
      if (op === '^' && ++powers > 4) throw Error('Too many powers.');
      const right = parse(op === '^' ? rank : rank + 1, depth + 1);
      if (op === '^' && right.kind === 'literal' && right.value > 32)
        throw Error('Exponent exceeds 32.');
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }
  const root = parse(0, 0);
  if (i !== tokens.length) throw Error('Expected an operator. Use * for multiplication.');
  function check(node: Node, depth: number, exponents: number) {
    if (depth > 16 || exponents > 2) throw Error('Expression exceeds the complexity budget.');
    if (node.kind === 'call') check(node.child, depth + 1, exponents);
    if (node.kind === 'binary') {
      check(node.left, depth + 1, exponents);
      check(node.right, depth + 1, exponents + Number(node.op === '^'));
    }
  }
  check(root, 0, 0);
  return root;
}

type Trace = { signs: string };
export function evaluate(
  node: Node,
  x: number,
  values: Record<string, number> = {},
  trace?: Trace,
): number {
  const run = (child: Node) => evaluate(child, x, values, trace);
  if (node.kind === 'literal') return node.value;
  if (node.kind === 'variable') return node.name === 'x' ? x : values[node.name];
  if (node.kind === 'call') {
    const t = run(node.child);
    if (!Number.isFinite(t)) return NaN;
    if (node.name === 'tan') {
      const cos = Math.cos(t);
      if (trace) trace.signs += cos < 0 ? '-' : '+';
      if (Math.abs(cos) < 1e-12) return NaN;
    }
    const y = node.name === '-' ? -t : node.name === '+' ? t : operations.get(node.name)!(t);
    return Number.isFinite(y) ? y : NaN;
  }
  const a = run(node.left),
    b = run(node.right);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  if (trace && (node.op === '/' || (node.op === '^' && b < 0)))
    trace.signs += (node.op === '/' ? b : a) < 0 ? '-' : '+';
  const y =
    node.op === '+'
      ? a + b
      : node.op === '-'
        ? a - b
        : node.op === '*'
          ? a * b
          : node.op === '/'
            ? a / b
            : Math.abs(b) <= 32
              ? Math.pow(a, b)
              : NaN;
  return Number.isFinite(y) ? y : NaN;
}

/** Explicit arrays prevent the renderer from evaluating syntax or refining without a bound.
 * A NaN pair starts a new SVG subpath, including poles between samples. */
export function sampleCurve(
  node: Node,
  xRange: [number, number],
  yRange: [number, number],
  values: Record<string, number>,
) {
  const xs: number[] = [],
    ys: number[] = [];
  const span = yRange[1] - yRange[0];
  let prior: string | undefined;
  for (let i = 0; i <= SAMPLES; i++) {
    const x = xRange[0] + ((xRange[1] - xRange[0]) * i) / SAMPLES,
      trace = { signs: '' };
    const y = evaluate(node, x, values, trace);
    const gap = !Number.isFinite(y) || y < yRange[0] - 4 * span || y > yRange[1] + 4 * span;
    if (prior !== undefined && (gap || prior !== trace.signs)) {
      xs.push(NaN);
      ys.push(NaN);
    }
    if (!gap) {
      xs.push(x);
      ys.push(y);
    }
    prior = gap ? undefined : trace.signs;
  }
  return { xs, ys };
}
