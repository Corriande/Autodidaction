import { mockLesson } from '../interactive/mock';
import regions from '../../phase2_harness/harness/fixtures/basic-book/highlight-regions.json';
import type { TutorProvider, TutorRequest, TutorResponse } from '../domain';
import fixture from '../../phase2_harness/harness/fixtures/basic-book/mock-tutor-responses.json';
import { validateTutorResponse } from './context';
import { runToolLoop } from './tools';

const scenarios = fixture.scenarios;
const canonicalPreference = scenarios.preferenceAwareExplanation.expectedPreference;

/** Deterministic offline provider; generated state is always a proposal, never a write. */
export class MockTutorProvider implements TutorProvider {
  private failNext = false;
  failNextRequest(): void {
    this.failNext = true;
  }

  async respond(request: TutorRequest, signal?: AbortSignal): Promise<TutorResponse> {
    signal?.throwIfAborted();
    if (this.failNext || request.userMessage === '[mock:fail]') {
      this.failNext = false;
      throw new Error(scenarios.providerFailure.error.message);
    }
    if (request.purpose === 'subject' && request.subjectContext) {
      const { observations, concept } = request.subjectContext;
      const note = observations[0];
      const prefix = note
        ? `From ${note.location}, your ${note.corrected ? 'corrected ' : ''}${note.kind === 'interpretation' ? 'approved interpretation' : 'note'} says “${note.text.slice(0, 400)}”. `
        : '';
      const polynomial = /polynomial/i.test(request.pageContext.text ?? '');
      const proof = /\b(proof|prove|independence)\b/i.test(
        [request.userMessage, concept].join(' '),
      );
      const linear =
        polynomial ||
        /\b(linear|independence|vectors?)\b/i.test(
          [request.userMessage, concept, request.pageContext.text].join(' '),
        );
      const exercise = /\b(exercise|practice)\b/i.test(request.userMessage);
      const tip =
        proof && !linear
          ? 'Which assumptions can you use, and what exactly does the conclusion require? Try rewriting it using the definition.'
          : proof
            ? polynomial && /coefficient/i.test(note?.text ?? '')
              ? 'Practice the coefficient step. In a zero linear combination of the polynomials, what equation comes from the constant term?'
              : (exercise ? 'Try this proof exercise. ' : '') +
                'How would you set up a linear combination of the ' +
                (polynomial ? 'polynomials' : 'vectors') +
                ' that equals zero? What would you need to show about its weights?'
            : 'Using ' +
              (concept ?? 'the central idea') +
              ', can you explain this in your own words and give a new example?';
      const reading =
        request.subjectContext.target === 'passage' &&
        /jugaba|hablábamos/i.test(request.pageContext.text ?? '') &&
        /explain|useful|worth|why/i.test(request.userMessage);
      const response = reading
        ? 'The imperfect describes a repeated past action here. Which phrase tells you how often it happened?' +
          (request.subjectContext.goals[0]
            ? ' This relates to your goal of ' + request.subjectContext.goals[0] + '.'
            : '')
        : tip;
      return { message: prefix + response, proposals: [] };
    }
    if (request.retrieval?.result) {
      const result = request.retrieval.result;
      const first = result.sources[0];
      return {
        message: first
          ? 'Supplementary web evidence [' +
            first.id +
            ']. ' +
            (first.snippet
              ? 'Compare the source snippet below with the definition in the textbook. Which part explains the same relationship?'
              : 'The cited source is available below. Check the original before relying on it.')
          : 'No usable external sources were returned.',
      };
    }
    const message = request.userMessage.trim();
    if (request.purpose === 'chat') {
      const educational = await mockLesson(request, signal);
      if (educational) return educational;
    }
    if (
      /^inspect (?:the )?current page[.!?]?$/i.test(message) &&
      (!request.purpose || request.purpose === 'chat')
    ) {
      const text = await runToolLoop(
        request,
        async (tools, results) => {
          const [result] = results;
          if (result) {
            if (!result.ok || result.id !== 'mock-read')
              throw new Error('Source inspection failed.');
            return {
              text: `Inspected page ${result.output.pageNumber}. ${result.output.text || 'No readable text was provided.'}`,
              calls: [],
            };
          }
          if (!tools.some((tool) => tool.name === 'get_current_page'))
            return { text: 'Open a textbook page before inspecting it.', calls: [] };
          return {
            text: '',
            calls: [
              {
                id: 'mock-read',
                name: 'get_current_page',
                arguments: { bookId: request.bookId, pageNumber: request.pageContext.pageNumber },
              },
            ],
          };
        },
        { enabled: true, signal },
      );
      return validateTutorResponse({ message: text, proposals: [] });
    }
    const highlightIds = request.selectedHighlights?.map((item) => item.highlight.id) ?? [];
    const chatIds = request.recentChat.map((item) => item.id);
    const sourcePages = [request.pageContext.pageNumber];
    const isCanonicalPage =
      request.pageContext.pageNumber === 6 &&
      /linear independence|linearly independent/i.test(request.pageContext.text ?? '');
    if (request.purpose === 'chat' && request.allowSuggestions !== false) {
      if (/I finally understand linear independence/i.test(message) && isCanonicalPage)
        return {
          message: 'You reported a breakthrough on this page. Would this be useful to revisit?',
          proposals: [
            {
              type: 'learning-note',
              body: 'I understand the role of the trivial solution in linear independence.',
              suggestedSourcePages: sourcePages,
            },
          ],
        };
      if (/It helped to see a drawing/i.test(message))
        return {
          message: 'The drawing helped here. Would you like to start with one next time?',
          proposals: [{ type: 'preference', text: 'Start with a drawing when possible.' }],
        };
      if (/^suggest a highlight/i.test(message) && isCanonicalPage && request.pageCount === 10)
        return {
          message: 'The original boxed condition anchors the definition.',
          proposals: [
            {
              type: 'highlight',
              pageNumber: 6,
              region: regions.visualHighlight.region,
              note: 'Condition for linear independence',
            },
          ],
        };
      if (/^suggest a review/i.test(message))
        return {
          message: 'Here is a review suggestion based on this page.',
          proposals: [
            {
              type: 'review',
              topic: request.sourceContext.section?.title ?? 'Page ' + sourcePages[0],
              reason: 'Revisit the reasoning in this example.',
              priority: 0.7,
              sourcePages,
            },
          ],
        };
    }
    const hasPreference = request.learnerContext.preferences.some(
      (preference) => preference.text === canonicalPreference,
    );
    if (
      isCanonicalPage &&
      (request.purpose === 'review-practice' || request.purpose === 'review-reassessment')
    ) {
      const evidence = request.reviewContext;
      const review = request.learnerContext.reviews.find((item) => item.id === evidence?.reviewId);
      if (
        !review ||
        !evidence ||
        review.sourcePages
          .slice(0, 10)
          .some(
            (page) => !evidence.pages.some((item) => item.pageNumber === page && item.text?.trim()),
          ) ||
        review.relatedHighlightIds
          ?.slice(0, 5)
          .some(
            (id) =>
              !evidence.highlights.some(
                (item) => item.highlight.id === id && item.image.startsWith('data:image/'),
              ),
          ) ||
        review.relatedNoteIds
          ?.slice(0, 20)
          .some((id) => !evidence.notes.some((item) => item.id === id)) ||
        review.relatedChatMessageIds
          ?.slice(0, 30)
          .some((id) => !evidence.chat.some((item) => item.id === id))
      ) {
        throw new Error(
          'Canonical review requires its original source pages and referenced highlight, note, and chat evidence.',
        );
      }
    }
    if (message === scenarios.continuationAfterImport.expectedUserMessage) {
      if (
        !isCanonicalPage ||
        !hasPreference ||
        !request.recentChat.some((item) => item.role === 'assistant') ||
        !request.recentChat.some((item) => item.role === 'user') ||
        !request.learnerContext.notes.some((item) => item.sourcePages?.includes(6)) ||
        !request.learnerContext.reviews.some((item) => item.sourcePages.includes(6))
      ) {
        throw new Error(
          'Restored continuation requires page 6, the geometric preference, recent chat, a learning note, and a review item.',
        );
      }
      return validateTutorResponse(structuredClone(scenarios.continuationAfterImport.response));
    }
    if (
      request.purpose === 'note' ||
      message === scenarios.learningNoteProposal.expectedUserMessage
    ) {
      return validateTutorResponse({
        message: scenarios.learningNoteProposal.response.message,
        proposals: [
          {
            ...scenarios.learningNoteProposal.response.proposals[0],
            ...(isCanonicalPage
              ? {}
              : {
                  title: `Insight from page ${request.pageContext.pageNumber}`,
                  body: `Return to the supplied passage on page ${request.pageContext.pageNumber}: ${(request.pageContext.text ?? '').slice(0, 500)}`,
                }),
            suggestedSourcePages: sourcePages,
            suggestedHighlightIds: highlightIds,
            suggestedChatMessageIds: chatIds,
          },
        ],
      });
    }
    if (request.purpose === 'review-proposal') {
      return validateTutorResponse({
        message: scenarios.reviewProposal.response.message,
        proposals: [
          {
            ...scenarios.reviewProposal.response.proposals[0],
            sourcePages,
            ...(isCanonicalPage
              ? {}
              : {
                  topic:
                    request.sourceContext.section?.title ??
                    `Page ${request.pageContext.pageNumber}`,
                  reason:
                    'The learner explicitly requested another opportunity to revisit this source passage.',
                }),
            relatedHighlightIds: highlightIds,
            relatedNoteIds: request.learnerContext.notes.map((note) => note.id),
            relatedChatMessageIds: chatIds,
          },
        ],
      });
    }
    if (request.purpose === 'review-practice')
      return isCanonicalPage
        ? validateTutorResponse(structuredClone(scenarios.reviewSession.response))
        : {
            message: `Restate the main idea of the supplied passage on page ${request.pageContext.pageNumber} in your own words, then compare your explanation with the textbook.`,
            proposals: [],
          };
    if (request.purpose === 'review-reassessment')
      return isCanonicalPage
        ? validateTutorResponse(structuredClone(scenarios.reviewReassessment.response))
        : {
            message:
              'This offline draft suggests revisiting the source passage once more; adjust its priority to reflect what you want to return to.',
            proposals: [
              {
                type: 'review-reassessment',
                priority: 0.45,
                reason:
                  'The learner practiced the source passage and may benefit from revisiting it once more.',
              },
            ],
          };
    if (request.purpose === 'highlight-description') {
      if (!request.selectedHighlights?.length)
        throw new Error('Select a highlight before requesting a description.');
      return {
        message: isCanonicalPage
          ? 'AI-derived description: the box shows a v₁ + b v₂ = 0, followed by “implies” and a = 0 and b = 0.'
          : `AI-derived description: a learner-selected source crop from page ${request.pageContext.pageNumber}.`,
        proposals: [],
      };
    }
    if (request.selectedHighlights?.length && isCanonicalPage)
      return validateTutorResponse(structuredClone(scenarios.highlightQuestion.response));
    if (isCanonicalPage && hasPreference)
      return validateTutorResponse(structuredClone(scenarios.preferenceAwareExplanation.response));
    if (isCanonicalPage && message === scenarios.pageExplanation.expectedUserMessage)
      return validateTutorResponse(structuredClone(scenarios.pageExplanation.response));
    if (isCanonicalPage && message === scenarios.followUpQuestion.expectedUserMessage)
      return validateTutorResponse(structuredClone(scenarios.followUpQuestion.response));
    return {
      message: `Let's examine page ${request.pageContext.pageNumber} of ${request.sourceContext.title}. ${
        request.pageContext.text
          ? 'We can work from the supplied textbook passage. Which part would you like to discuss?'
          : 'More source context is needed before I can explain what the textbook says.'
      }`,
      proposals: [],
    };
  }
}
