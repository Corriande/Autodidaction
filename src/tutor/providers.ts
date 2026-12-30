import { nativeCapability } from '../search/native';

/** Only the public selection crosses into the tutor runtime. Never part of BundleState. */
export const providerLabels = {
  mock: 'Offline mock',
  chatgpt: 'ChatGPT',
  openai: 'OpenAI API',
  claude: 'Claude API',
  gemini: 'Gemini API',
  compatible: 'Custom / Local',
} as const;

export type ProviderId = keyof typeof providerLabels;
export type LiveProviderId = Exclude<ProviderId, 'mock'>;
export interface ProviderCapabilities {
  text: boolean;
  vision: boolean;
  tools?: boolean;
  structuredOutput: boolean;
}
export interface ProviderConfig {
  id: LiveProviderId;
  model: string;
  vision: boolean;
  tools?: boolean;
  apiKey?: string;
  baseUrl?: string;
  useEnvironmentKey?: boolean;
  clientId?: string;
}
export interface ProviderSession {
  /** Only a supported, scoped provider signal belongs here. No adapter fabricates one. */
  allowance?: {
    scope: string;
    remaining: number;
    unit: 'requests' | 'tokens';
    observedAt: number;
    resetsAt: number;
  };
  id: LiveProviderId;
  model: string;
  baseUrl?: string;
  handle: string;
  capabilities: ProviderCapabilities;
}

export const noVisionMessage =
  'This model is set to text only and cannot inspect page or highlight images. Enable images for a vision model or select a different provider.';

type Feature = 'Text' | 'Images' | 'Streaming' | 'Tools' | 'Structured output' | 'Native search';
type Evidence = 'declared' | 'adapter' | 'probe' | 'fixture' | 'unverified';
type Support = 'supported' | 'unsupported' | 'unknown';
export type CapabilityProfile = Record<Feature, { status: Support; evidence: Evidence }>;
export function capabilityProfile(
  id: ProviderId,
  vision: boolean,
  tools: boolean,
  tested = false,
  model = '',
): CapabilityProfile {
  const mock = id === 'mock';
  const native = nativeCapability(id, model.trim());
  const declared = (enabled: boolean): CapabilityProfile[Feature] =>
    mock
      ? { status: 'supported', evidence: 'fixture' }
      : enabled
        ? { status: 'supported', evidence: 'declared' }
        : { status: 'unknown', evidence: 'unverified' };
  const unavailable = { status: 'unsupported', evidence: 'adapter' } as const;
  const probe = { status: 'supported', evidence: 'probe' } as const;
  const unknown = { status: 'unknown', evidence: 'unverified' } as const;
  return {
    Text: tested ? probe : mock ? declared(true) : unknown,
    Images: declared(vision),
    Streaming: id === 'chatgpt' || id === 'openai' ? (tested ? probe : unknown) : unavailable,
    Tools: declared(tools),
    'Structured output': mock
      ? declared(true)
      : id === 'openai' || id === 'gemini'
        ? tested
          ? probe
          : unknown
        : unavailable,
    'Native search':
      native === 'unsupported'
        ? unavailable
        : native === 'documented'
          ? { status: 'supported', evidence: 'adapter' }
          : unknown,
  };
}
