import { newId } from '../domain';
import { sha256 } from '../reader/hash';
import { SourceSchema, type Source } from './model';

type Span = { start: number; end: number; quote: string };
export type ArticleDraft = { title: string; author: string; text: string };
const MAX_TEXT = 1_000_000,
  MAX_HTML = 2_000_000,
  MAX_SPAN = 12_000;

// Address the stored UTF-16 string directly. Whitespace belongs to the capture,
// outside sentence anchors. No case folding, translation or NFC normalization.
export function sentences(text: string): Span[] {
  const sentence = new Intl.Segmenter('es', { granularity: 'sentence' });
  const spans: Span[] = [];
  for (const { segment, index } of sentence.segment(text)) {
    let start = index + segment.length - segment.trimStart().length;
    const end = index + segment.trimEnd().length;
    while (start < end) {
      let stop = Math.min(start + MAX_SPAN, end);
      if (stop < end) {
        const space = text.lastIndexOf(' ', stop);
        if (space > start + MAX_SPAN / 2) stop = space;
        else if (/[\uDC00-\uDFFF]/.test(text[stop])) stop--;
      }
      const quote = text.slice(start, stop).trimEnd();
      if (quote) spans.push({ start, end: start + quote.length, quote });
      start = stop;
      while (start < end && /\s/.test(text[start])) start++;
    }
  }
  return spans;
}

// Retrieval is browser-only. No server proxy, login, redirects or query tokens.
export function articleAddress(input: string): string {
  const bad = () =>
    Error('Use a public HTTPS article address without login, port, query or fragment.');
  if (input.length > 2048 || !URL.canParse(input) || /[?#\\\s]/.test(input.trim())) throw bad();
  const u = new URL(input);
  const host = u.hostname;
  if (
    u.protocol !== 'https:' ||
    u.username ||
    u.password ||
    u.port ||
    host.length > 253 ||
    !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host) ||
    host
      .split('.')
      .some(
        (label) => !label || label.length > 63 || label.startsWith('-') || label.endsWith('-'),
      ) ||
    /\.(?:localhost|local|internal|lan|home|arpa)$/i.test(host)
  )
    throw bad();
  return u.href;
}

export async function captureText(
  title: string,
  text: string,
  url?: string,
  author?: string,
): Promise<Source> {
  if (!text.trim() || text.length > MAX_TEXT)
    throw Error('Enter a passage of 1 to 1,000,000 characters.');
  return SourceSchema.parse({
    id: newId(),
    kind: 'text',
    enabled: true,
    pages: 1,
    title: title.trim() || 'Pasted passage',
    url: url?.trim() ? articleAddress(url) : undefined,
    author: author?.trim() || undefined,
    version: await sha256(new TextEncoder().encode(text)),
    text,
  });
}

function normalized(value: string | null | undefined) {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

// Parse in the inert content of a detached template. No nodes or HTML from
// the document are ever attached to the active page. Only plain text leaves.
export function extractArticle(html: string): ArticleDraft {
  const template = document.implementation.createHTMLDocument('').createElement('template');
  template.innerHTML = html;
  const dom = template.content;
  dom
    .querySelectorAll(
      'script,style,iframe,link,noscript,nav,footer,aside,form,template,svg,canvas,object,embed,button,dialog,[hidden],[aria-hidden="true"],[role="navigation"],[role="contentinfo"]',
    )
    .forEach((n) => n.remove());
  const root = dom.querySelector('article') ?? dom.querySelector('main,[role=main]') ?? dom;
  const title =
    normalized(root.querySelector('h1')?.textContent) ||
    normalized(dom.querySelector('meta[property="og:title"]')?.getAttribute('content')) ||
    normalized(dom.querySelector('title')?.textContent);
  const byline = root.querySelector('[rel="author"],[itemprop="author"],.byline,.author');
  const author =
    normalized(dom.querySelector('meta[name="author" i]')?.getAttribute('content')) ||
    normalized(byline?.textContent);
  byline?.remove();
  root
    .querySelectorAll('header,h1,time,figure,.byline,.author,[rel="author"]')
    .forEach((n) => n.remove());
  root.querySelectorAll('br').forEach((n) => n.replaceWith('\n'));
  const paragraphs = Array.from(root.querySelectorAll('p,li,h2,h3,h4,blockquote,pre'))
    .filter((n) => !n.querySelector('p,li,blockquote,pre'))
    .map((n) => normalized(n.textContent))
    .filter(Boolean);
  const text = paragraphs.join('\n\n') || (root !== dom ? normalized(root.textContent) : '');
  if (!text || text.length > MAX_TEXT)
    throw Error('No usable article text. Paste the passage instead.');
  return { title: title.slice(0, 300), author: author.slice(0, 300), text };
}

export async function fetchArticle(input: string, signal: AbortSignal): Promise<ArticleDraft> {
  const url = articleAddress(input);
  const response = await fetch(url, {
    signal,
    mode: 'cors',
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
  });
  if (
    !response.ok ||
    !response.body ||
    !/^text\/html(?:;|$)/i.test(response.headers.get('content-type') ?? '')
  ) {
    await response.body?.cancel();
    throw Error('Article unavailable. Paste the passage instead.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0,
    html = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_HTML) throw Error('Article too large. Paste a shorter passage instead.');
      html += decoder.decode(value, { stream: true });
    }
    return extractArticle(html + decoder.decode());
  } finally {
    await reader.cancel();
  }
}
