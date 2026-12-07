import type { TutorProvider, TutorRequest, TutorResponse } from '../domain';
import fixture from '../../autodidaction_dev_harness/harness/fixtures/basic-book/mock-tutor-responses.json';
import { validateTutorResponse } from './context';

const scenarios = fixture.scenarios;
const canonicalPreference = scenarios.preferenceAwareExplanation.expectedPreference;

/** Deterministic offline provider; generated state is always a proposal, never a write. */
export class MockTutorProvider implements TutorProvider {
  private failNext = false;
  failNextRequest(): void {
    this.failNext = true;
  }

  async respond(request: TutorRequest): Promise<TutorResponse> {
    if (this.failNext || request.userMessage === '[mock:fail]') {
      this.failNext = false;
      throw new Error(scenarios.providerFailure.error.message);
    }
    const message = request.userMessage.trim();
    const highlightIds = request.selectedHighlights?.map((item) => item.highlight.id) ?? [];
    const chatIds = request.recentChat.map((item) => item.id);
    const sourcePages = [request.pageContext.pageNumber];
    const isCanonicalPage =
      request.pageContext.pageNumber === 6 &&
      /linear independence|linearly independent/i.test(request.pageContext.text ?? '');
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
