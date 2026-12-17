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
  structuredOutput: boolean;
}
export interface ProviderConfig {
  id: LiveProviderId;
  model: string;
  vision: boolean;
  apiKey?: string;
  baseUrl?: string;
  useEnvironmentKey?: boolean;
  clientId?: string;
}
export interface ProviderSession {
  id: LiveProviderId;
  model: string;
  baseUrl?: string;
  handle: string;
  capabilities: ProviderCapabilities;
}

export const noVisionMessage =
  'This model is set to text only and cannot inspect page or highlight images. Enable images for a vision model or select a different provider.';
