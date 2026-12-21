import { memo } from 'react';
import Markdown from 'react-markdown';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { renderToString } from 'katex';
import 'katex/dist/katex.min.css';
import './math.css';

type Formula = { raw: string; tex: string; display: boolean };
const maxLength = 2048,
  maxCount = 64,
  maxTotal = 8192;
const delimiters: Record<string, string> = { $$: '$$', $: '$', '\\(': '\\)', '\\[': '\\]' };
const tick = String.fromCharCode(96);

// The Markdown parser knows which source spans are code, including nested/indented fences.
// Keep their original bytes and do not look for math across a code boundary.
function protectedSpans(text: string) {
  const spans: Array<[number, number]> = [];
  type Node = {
    type: string;
    position?: { start: { offset?: number }; end: { offset?: number } };
    children?: Node[];
  };
  function visit(node: Node) {
    if (['inlineCode', 'code', 'html', 'image', 'definition'].includes(node.type)) {
      const start = node.position?.start.offset,
        end = node.position?.end.offset;
      if (start !== undefined && end !== undefined) spans.push([start, end]);
    } else node.children?.forEach(visit);
  }
  visit(fromMarkdown(text));
  return spans;
}

// Mask completed formulas before prose Markdown can consume backslashes, underscores or stars.
// Only a marker at its exact generated source offset is rendered. User code always stays code.
function tokenize(source: string) {
  const formulas = new Map<number, Formula>();
  if (!/[$]|\\[[(]/.test(source)) return { text: source, formulas };
  const spans = protectedSpans(source);
  let text = '',
    span = 0,
    total = 0;
  for (let i = 0; i < source.length;) {
    const [stop, end] = spans[span] ?? [source.length, source.length];
    if (i >= stop) {
      text += source.slice(i, end);
      i = end;
      span++;
      continue;
    }
    const left = source.slice(i, i + 2);
    const opener = Object.hasOwn(delimiters, left) ? left : source[i] === '$' ? '$' : '';
    if (!opener) {
      const n = source[i] === '\\' ? 2 : 1;
      text += source.slice(i, i + n);
      i += n;
      continue;
    }
    const close = delimiters[opener],
      display = opener === '$$' || opener === '\\[';
    const start = i + opener.length;
    const currency =
      opener === '$' &&
      /^(?:\s|\d[\d,]*(?:\.\d+)?(?:\s+[\p{L}$]|[,;:]|$))/u.test(source.slice(start, start + 100));
    if (currency) {
      text += '$';
      i++;
      continue;
    }
    let j = start;
    while (j < stop && j - start <= maxLength) {
      if (source.startsWith(close, j)) break;
      if (!display && source[j] === '\n') break;
      j += source[j] === '\\' ? 2 : 1;
    }
    if (
      j >= stop ||
      j - start > maxLength ||
      !source.startsWith(close, j) ||
      (opener === '$' && (/\s/.test(source[j - 1]) || /\d/.test(source[j + 1] ?? '')))
    ) {
      // CommonMark consumes the slash in an unfinished \( or \[. Preserve it for reading.
      text += (opener.startsWith('\\') ? '\\' : '') + opener;
      i = start;
      continue;
    }
    const tex = source.slice(start, j),
      raw = source.slice(i, j + close.length);
    if (formulas.size >= maxCount || total + tex.length > maxTotal) {
      text += source.slice(i);
      break;
    }
    total += tex.length;
    formulas.set(text.length, { raw, tex, display });
    text += tick + 'formula' + formulas.size + tick;
    i = j + close.length;
  }
  return { text, formulas };
}

const unsupported =
  /\\(?:href|url|includegraphics|html\w*|[egx]?def|global|let|futurelet|newcommand|renewcommand|providecommand|expandafter|csname|require)\b/i;
function Equation({ raw, tex, display }: Formula) {
  const fallback = <code className="math-source">{raw}</code>;
  if (!tex.trim() || unsupported.test(tex)) return fallback;
  try {
    // Only KaTeX-authored output can reach this sink. Source text and parse errors are escaped by React.
    const markup = renderToString(tex, {
      displayMode: display,
      output: 'htmlAndMathml',
      trust: false,
      throwOnError: true,
      strict: 'error',
      maxExpand: 200,
      maxSize: 20,
      macros: {},
      globalGroup: false,
    });
    if (markup.length > 150000) return fallback;
    return (
      <span
        className={display ? 'math-display' : 'math-inline'}
        dangerouslySetInnerHTML={{ __html: markup }}
      />
    );
  } catch {
    return fallback;
  }
}

export const MathText = memo(function MathText({
  text,
  inline = false,
}: {
  text: string;
  inline?: boolean;
}) {
  const Tag = inline ? 'span' : 'div';
  if (text.length > 32768) return <Tag className="study-prose">{text}</Tag>;
  let parsed: ReturnType<typeof tokenize>;
  try {
    parsed = tokenize(text);
  } catch {
    return <Tag className="study-prose">{text}</Tag>;
  }
  return (
    <Tag className="study-prose">
      <Markdown
        urlTransform={() => ''}
        allowedElements={inline ? ['strong', 'em', 'code', 'br', 'a', 'img'] : undefined}
        unwrapDisallowed
        components={{
          a: ({ children }) => <span>{children}</span>,
          img: ({ alt }) => <span>{alt || 'Image omitted'}</span>,
          code: ({ node, children }) => {
            const formula = parsed.formulas.get(node?.position?.start.offset ?? -1);
            return formula ? <Equation {...formula} /> : <code>{children}</code>;
          },
        }}
      >
        {parsed.text}
      </Markdown>
    </Tag>
  );
});
