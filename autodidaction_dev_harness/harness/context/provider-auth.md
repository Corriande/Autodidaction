# Provider authentication research

Checked: 2026-12-05 (America/New_York). This is implementation context, not a change to D026–D028. No credentials or external sign-in were used for this research.

## Verified availability

Official documentation now describes Sign in with ChatGPT for open-source and locally hosted apps, including optional ChatGPT-plan inference. It is incorrect to report delegated inference as categorically unavailable. Actual eligibility, consent, workspace policy, and account-specific models still require an authenticated test. Commercial/remote partner availability is a different integration and must not be confused with the local OSS route. [OSS overview](https://developers.openai.com/siwc/token-sharing-open-source), [September 2026 integration article](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt).

## Local delegated route

The local runtime should own OAuth and credentials. Start a loopback callback on `127.0.0.1`, generate fresh state, nonce, and PKCE S256 values, and open the authorization URL in the browser. Persist a host UUID URI; first registration uses `dynamic_agent_client` and the actual app name. Save the issued client ID returned to the callback, reuse it on later sign-ins, and exchange the code with that ID. Request identity scopes plus `offline_access resource.invoke chatgpt.tokens.use.direct`, with resource `https://api.openai.com/v1`. Validate state, ID-token signature/issuer/audience/expiry/nonce, and granted direct-inference scope. No client secret or API key is needed for this route. [Registration and sign-in](https://developers.openai.com/siwc/token-sharing-open-source/sign-in).

Discovery is `https://auth.openai.com/.well-known/openid-configuration`; the documented issuer is `https://auth.openai.com`, authorization endpoint `/api/accounts/authorize`, token endpoint `/api/accounts/oauth/token`, and JWKS path `/.well-known/jwks.json`. Prefer a maintained JWT/OIDC library for verification. [Endpoint discovery and verification](https://developers.openai.com/siwc/website).

Keep tokens in protected local runtime storage, never browser storage or the learner bundle. Save each issued-client/verified-account registration separately; write credentials atomically with owner-only permissions. Serialize refreshes and persist rotated credentials together. Signing out stops use and attempts refresh-token revocation using discovery metadata; retain the nonsecret client/host registration for future sign-in. [Accounts and sessions](https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions).

## Inference contract

Use OAuth bearer credentials with the public `POST https://api.openai.com/v1/responses`; do not use private ChatGPT backend endpoints. Fetch the account's `/v1/models` catalog and select a listed model. For delegated HTTP inference, send `store:false`, `stream:true`, and an array of relevant input messages. Consume SSE through `response.completed`; a text delta alone is not success. Handle failed, incomplete, and interrupted streams without persisting an assistant response as successful. [Models and inference](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference).

The preview accepts text and images when the selected model supports them. Use `instructions` or developer messages, omit HTTP `previous_response_id`, and supply required recent history explicitly. Unsupported options include `max_output_tokens`, `temperature`, `conversation`, and background requests. This fits the harness's local transcript and context-builder boundaries. [Preview limitations](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations).

Consent, admission, usage-limit, transport, and model failures must be visible connection/provider states. Never silently change from ChatGPT plan billing to API billing. Preserve local learning state and allow retry; a missing direct-inference scope means sign-in may succeed but inference is disabled. [Errors and recovery](https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery).

## Optional API-key route

A small localhost server can read `OPENAI_API_KEY` and an explicitly configured model from its process environment, call Responses, and return the validated provider-independent response. The React bundle must never contain the key or use a `VITE_`-prefixed secret. The same local server can serve the built application so no central AutoDidaction account or database is introduced. This is an explicit alternative connection mode, not automatic fallback billing. [API authentication](https://developers.openai.com/api/reference/overview).

## Implementation consequence and verification boundary

A local OAuth service is feasible according to fetched documentation. A real completed inference remains unverified until a learner authorizes the application and an eligible model responds. The deterministic mock remains the required automated acceptance provider. Unit/integration tests may inject OAuth HTTP responses to test state, PKCE, identity/scope rejection, and streaming failures; these tests must not be described as a live smoke test. No external-auth blocker has been demonstrated by this research alone.
