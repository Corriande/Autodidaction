# M7 — Preferences

## Purpose
Implement explicit learner-authored tutoring preferences without constructing a hidden learner profile.

## Model

```ts
interface LearnerPreference {
  id: string;
  bookId: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}
```

## Rules
Preferences are natural-language instructions written or explicitly approved by the user, for example:

- “Use geometric explanations before symbolic ones.”
- “Give hints before answers.”
- “Prefer textbook exercises.”

Do not infer or persist labels such as “visual learner”, confidence, personality, or ability.

## CRUD
Provide create/list/edit/delete through `PreferenceRepository`. Validate non-empty text and a reasonable maximum length. Prevent or warn on exact duplicates.

## Tutor context
Inject preferences deterministically and clearly separately from system/source instructions. Source grounding and safety/system rules override contradictory preferences.

Do not duplicate preference text in hidden provider prompts.

## Persistence/bundle
Persist through refresh and `learning/preferences.json`. Restored preferences must actually affect the next `TutorRequest`, not merely render in UI.

## No inference
Ordinary chat interactions must never create preference records automatically.

## UI
Use a small “Preferences” surface, not “Learner Profile.” Support desktop/mobile and keyboard-accessible editing.

## Tests
- create/edit/delete;
- stable ID/timestamps;
- refresh restoration;
- bundle round trip;
- tutor-context injection;
- edit/delete propagation to subsequent requests;
- no-inference test after ordinary chat;
- duplicate/empty validation.

## Acceptance
M7 passes only if explicit preferences survive restoration and demonstrably enter tutor context while chat alone never creates them.
