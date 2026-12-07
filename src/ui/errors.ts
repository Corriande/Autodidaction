import { z } from 'zod';
export function userError(error: unknown): string {
  return error instanceof z.ZodError
    ? `Please check your entry: ${error.issues[0]?.message ?? 'invalid value'}`
    : error instanceof Error
      ? error.message.slice(0, 600)
      : 'Something went wrong. Please try again.';
}
