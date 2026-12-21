import type { TutorRequest, TutorResponse } from '../domain';
import { runToolLoop, type ToolCall } from '../tutor/tools';
import { chartExample } from './chart';
import { geometryExample, plotExample } from './planes';
import type { Part } from './contracts';
import { withParts } from './presentation';

export async function mockLesson(
  r: TutorRequest,
  signal?: AbortSignal,
): Promise<TutorResponse | undefined> {
  const text = r.userMessage.trim(),
    page = r.pageContext.pageNumber;
  if (r.interaction) {
    const { component: c, event: e } = r.interaction;
    if (c.spec.kind === 'quiz') {
      const first = e.answer === 'a';
      return {
        message: first
          ? 'Yes. Independent vectors give zero only when both coefficients are zero. Can you check this coordinate by coordinate?'
          : 'Try setting each coordinate of $au+bv$ equal to zero. Can either coefficient be nonzero?',
        proposals:
          r.allowSuggestions === false
            ? []
            : first
              ? [
                  {
                    type: 'learning-note',
                    body: 'I can test linear independence by solving for the coefficients of the zero vector.',
                    suggestedSourcePages: [page],
                  },
                ]
              : [
                  {
                    type: 'preference',
                    text: 'Start with a coordinate-by-coordinate check before the general rule.',
                  },
                ],
      };
    }
    if (e.kind === 'plot')
      return {
        message:
          'At $a=' +
          e.values?.a +
          '$, the height at $x=1$ is ' +
          e.values?.a +
          '. Compare that with the height at $x=2$.',
      };
    if (e.kind === 'geometry')
      return {
        message:
          'Compare the sum arrow with the endpoint of the two head-to-tail arrows. Your scale was ' +
          (e.values?.scale ?? 1) +
          '.',
      };
    return {
      message:
        'Consider observation ' +
        ((e.values?.row ?? 0) + 1) +
        '. How does it compare with the neighboring observations?',
    };
  }
  if (/^show math examples/i.test(text))
    return {
      message:
        'The vector $v=(1,2)$ is a column in this matrix.\n\n$$\\begin{bmatrix}1&0\\\\2&1\\end{bmatrix}$$\n\nA literal $5 and code ' +
        String.fromCharCode(96) +
        '$x$' +
        String.fromCharCode(96) +
        ' stay as written.',
    };
  let name = '',
    spec: unknown,
    intro = '',
    practiceId: string | undefined;
  const chart = /\b(bar|scatter|line) chart\b/i.exec(text);
  const quiz =
    /^(?:quiz me|ask (?:me )?a multiple.choice question)(?: on exercise ([\d.a-z]+))?[.!?]?$/i.exec(
      text,
    );
  if (quiz) {
    const saved = quiz[1] ? r.practiceContext?.find((p) => p.number === quiz[1]) : undefined;
    if (
      quiz[1] &&
      (!saved || !saved.question.includes('Are [1, 0] and [0, 1] linearly independent?'))
    )
      return {
        message:
          'The offline exercise quiz uses saved exercise 1 on page 9 of the sample book. Try “Quiz me” for a generated check.',
      };
    name = 'present_multiple_choice';
    practiceId = saved?.id;
    intro = 'Consider the equation $au+bv=0$.';
    spec = {
      question: saved?.question ?? 'Are $u=(1,0)$ and $v=(0,1)$ linearly independent?',
      options: [
        { id: 'a', label: 'Yes, only $a=b=0$ works.' },
        { id: 'b', label: 'No, their sum is zero.' },
        { id: 'c', label: 'It depends on the order of the vectors.' },
      ],
    };
  } else if (/^(?:plot|show|graph) (?:me )?(?:a |the )?parabola/i.test(text)) {
    name = 'plot_functions';
    spec = plotExample;
    intro = 'Explore $y=ax^2$ by changing the coefficient.';
  } else if (/^(?:show|visualize|plot) (?:me )?(?:a |the )?vector addition/i.test(text)) {
    name = 'visualize_vectors';
    spec = geometryExample;
    intro = 'Follow the vectors head to tail.';
  } else if (chart && /^show/i.test(text)) {
    name = 'present_chart';
    spec = chartExample(chart[1].toLowerCase() as 'scatter' | 'line' | 'bar');
    intro = 'Here is an illustrative dataset.';
  } else return;
  const call: ToolCall = {
    id: 'mock-' + crypto.randomUUID(),
    name,
    arguments: { spec, intro, ...(practiceId ? { practiceId } : {}) },
  };
  const parts: Part[] = [];
  const message = await runToolLoop(
    r,
    async (_tools, results) =>
      results.length
        ? {
            calls: [],
            text: results[0].ok
              ? quiz
                ? 'Choose one answer and submit when ready.'
                : 'What changes as you explore?'
              : 'The activity could not be validated. We can continue in text.',
          }
        : { calls: [call], text: '' },
    {
      enabled: true,
      signal,
      permitted: (op) => op === 'presentation',
      onPart: (p) => parts.push(p),
    },
  );
  return withParts({ message }, parts);
}
