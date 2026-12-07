import { PrioritySchema, TimestampSchema, type ReviewItem } from '../domain';

export function intervalDays(priority: number): number | undefined {
  PrioritySchema.parse(priority);
  if (priority >= 0.8) return 1;
  if (priority >= 0.6) return 3;
  if (priority >= 0.4) return 7;
  if (priority >= 0.2) return 14;
  return undefined;
}

/** UTC elapsed days: identical priority and reference time always produce the same date. */
export function scheduleReview(priority: number, at: string): string | undefined {
  TimestampSchema.parse(at);
  const days = intervalDays(priority);
  return days === undefined
    ? undefined
    : new Date(Date.parse(at) + days * 24 * 60 * 60 * 1000).toISOString();
}

export function getDueReviews(items: ReviewItem[], at: string): ReviewItem[] {
  TimestampSchema.parse(at);
  const now = Date.parse(at);
  return items
    .filter((item) => item.nextReviewAt !== undefined && Date.parse(item.nextReviewAt) <= now)
    .sort(
      (a, b) =>
        Date.parse(a.nextReviewAt!) - Date.parse(b.nextReviewAt!) ||
        b.priority - a.priority ||
        a.id.localeCompare(b.id),
    );
}
