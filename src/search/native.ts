// Exact API model IDs checked against the providers' hosted web-search guides.
// This is a documented request shape, not a prediction of an account's entitlement.
const openai = new Set([
  'gpt-6.3-astra',
  'gpt-6.2-sol',
  'gpt-5.4',
  'gpt-5.4-2026-03-05',
  'gpt-5.4-mini',
  'gpt-5.4-mini-2026-03-17',
]);
const claude = new Set([
  'claude-opus-5-5',
  'claude-sonnet-5-5',
  'claude-haiku-5-5',
  'claude-opus-4-8',
  'claude-opus-4-7',
  'claude-opus-4-6',
  'claude-sonnet-4-6',
]);

export function nativeCapability(
  id: string,
  model: string,
): 'documented' | 'unknown' | 'unsupported' {
  const models = id === 'openai' ? openai : id === 'claude' ? claude : undefined;
  // Google grounding requires the original display with its search suggestions and
  // a restricted retention/continuation flow incompatible with portable citations.
  // No native product is assumed for delegated OAuth or compatible endpoints.
  if (!models) return 'unsupported';
  return models.has(model) ? 'documented' : 'unknown';
}
