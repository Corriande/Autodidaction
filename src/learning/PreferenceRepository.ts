import { LearnerPreferenceSchema, newId, nowISO, type LearnerPreference } from '../domain';
import type { Environment } from '../app/Environment';

/** Only explicit learner CRUD creates or changes preferences. Chat has no write path here. */
export class PreferenceRepository {
  constructor(
    private readonly environment: Environment,
    private readonly clock: () => string = nowISO,
  ) {}

  list(): LearnerPreference[] {
    return structuredClone(this.environment.getSnapshot().data?.state.preferences ?? []);
  }

  private activeBookId(): string {
    const id = this.environment.getSnapshot().data?.state.book.id;
    if (!id) throw new Error('Open a textbook before editing preferences.');
    return id;
  }

  async create(text: string): Promise<LearnerPreference> {
    const bookId = this.activeBookId(),
      at = this.clock();
    const preference = LearnerPreferenceSchema.parse({
      id: newId(),
      bookId,
      text,
      createdAt: at,
      updatedAt: at,
    });
    await this.environment.update((state) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      if (state.preferences.some((item) => item.text === preference.text))
        throw new Error('This preference already exists.');
      state.preferences.push(preference);
    });
    return structuredClone(preference);
  }

  async update(id: string, text: string): Promise<LearnerPreference> {
    const bookId = this.activeBookId();
    const normalized = LearnerPreferenceSchema.shape.text.parse(text);
    const result = await this.environment.update((state) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      const index = state.preferences.findIndex((item) => item.id === id);
      if (index < 0) throw new Error('This preference no longer exists.');
      if (state.preferences.some((item) => item.id !== id && item.text === normalized))
        throw new Error('This preference already exists.');
      state.preferences[index] = LearnerPreferenceSchema.parse({
        ...state.preferences[index],
        text: normalized,
        updatedAt: this.clock(),
      });
    });
    return structuredClone(result.state.preferences.find((item) => item.id === id)!);
  }

  async delete(id: string): Promise<void> {
    const bookId = this.activeBookId();
    await this.environment.update((state) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      const index = state.preferences.findIndex((item) => item.id === id);
      if (index < 0) throw new Error('This preference no longer exists.');
      state.preferences.splice(index, 1);
    });
  }
}
