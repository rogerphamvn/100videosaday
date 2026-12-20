import { researchWithJev } from './research/jev-client.mjs';
import { IntegrationError, fetchAndReadWithTimeout } from './shared.mjs';
import { PilotBudgetError, commitPilotBudget, holdPilotBudget, releasePilotBudget, reservePilotBudget } from './pilot-budget.mjs';
import { AutopilotBudgetError, commitAutopilotBudget, holdAutopilotBudget, releaseAutopilotBudget, reserveAutopilotBudget } from './autopilot-budget.mjs';
import {
  applyOpenRouterPromptCaching,
  boundedStageContext,
  buildStableSystemPrompt,
  cacheUsageMetrics,
  conservativeCacheWriteMultiplier,
  sanitizeProviderUsage
} from './prompt-efficiency.mjs';
import megaPromptSchema from '../contracts/mega-prompt.schema.json' with { type: 'json' };
import negativePromptSchema from '../contracts/negative-prompt.schema.json' with { type: 'json' };

const OPENROUTER_MODELS_URL = 'https://openrouter.ai/api/v1/models';
const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_KEY_URL = 'https://openrouter.ai/api/v1/key';
const OPENROUTER_GENERATION_URL = 'https://openrouter.ai/api/v1/generation';
const KIE_ANTHROPIC_MESSAGES_URL = 'https://api.kie.ai/anthropic/v1/messages';
const KIE_ANTHROPIC_VERSION = '2023-06-01';
const MAX_PROVIDER_RESPONSE_BYTES = 1_048_576;
const MAX_CATALOG_RESPONSE_BYTES = 4_194_304;
const PILOT_MAX_USD = 2;
const PILOT_BILLING_MODES = Object.freeze({
  strict: 'strict_total',
  openrouterCredits: 'openrouter_credits'
});
const PILOT_STAGE_OUTPUT_TOKENS = Object.freeze({ analyze: 2_048, research: 3_072, strategy: 3_072, prompts: 8_192 });
// This deliberately exceeds Claude's documented visual-token ceiling for a
// single bounded image. The workflow upload path independently enforces a
// 1,600 px maximum edge before any provider request is constructed.
const PILOT_IMAGE_TOKEN_ALLOWANCE = 20_000;
const PILOT_REQUEST_OVERHEAD_TOKENS = 2_048;
const PILOT_WEB_SEARCH_ALLOWANCE_USD = 0.02;
const PROMPT_AUTHOR_MODELS = new Map([
  ['anthropic/claude-opus-5.5', 'claude-opus-5.5'],
  ['openai/gpt-6.1-sol', 'gpt-6.1-sol']
]);
const STAGE_MODEL_POLICY = Object.freeze({
  analyze: ['anthropic/claude-opus-5.5'],
  research: ['google/gemini-3.8-flash'],
  strategy: ['anthropic/claude-opus-5.5'],
  prompt: [...PROMPT_AUTHOR_MODELS.keys()]
});

const MEDIA_CAPABILITIES = new Map([
  ['fal:openai/gpt-image-2.5/flare/text-to-image', { mediaType: 'image', negativeChannel: false, inputProfile: 'fal-image' }],
  ['fal:openai/gpt-image-2.5/sunburst/text-to-image', { mediaType: 'image', negativeChannel: false, inputProfile: 'fal-image' }],
  ['fal:google/gemini-omni-flash/v1.1/text-to-video', { mediaType: 'video', negativeChannel: false, inputProfile: 'fal-video', aspectRatios: ['16:9', '9:16'], durationPolicy: 'env_preflight' }],
  ['fal:bytedance/seedance-2.5/text-to-video', { mediaType: 'video', negativeChannel: false, inputProfile: 'fal-video', aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'], minDuration: 4, maxDuration: 30 }],
  ['replicate:openai/gpt-image-2.5-flare', { mediaType: 'image', negativeChannel: false, inputProfile: 'replicate-image' }],
  ['replicate:openai/gpt-image-2.5-sunburst', { mediaType: 'image', negativeChannel: false, inputProfile: 'replicate-image' }],
  ['replicate:google/gemini-omni-1.1', { mediaType: 'video', negativeChannel: false, inputProfile: 'replicate-video', aspectRatios: ['16:9', '9:16'], durationPolicy: 'env_preflight' }],
  ['replicate:bytedance/seedance-2.5', { mediaType: 'video', negativeChannel: false, inputProfile: 'replicate-video', aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'], minDuration: 4, maxDuration: 30 }]
]);

export class WorkflowProviderError extends Error {
  constructor(code, message, status = 502, details = undefined) {
    super(message);
    this.name = 'WorkflowProviderError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function requiredEnv(env, name, minimum = 1) {
  const value = typeof env?.[name] === 'string' ? env[name].trim() : '';
  if (value.length < minimum) throw new WorkflowProviderError('provider_not_configured', `${name} is not configured.`, 503, { binding: name });
  return value;
}

function requiredStageModel(env, stage) {
  const binding = `WORKFLOW_${stage.toUpperCase()}_MODEL_ID`;
  const modelId = requiredEnv(env, binding);
  const allowed = STAGE_MODEL_POLICY[stage] || [];
  if (!allowed.includes(modelId)) {
    throw new WorkflowProviderError('workflow_model_policy_mismatch', `${binding} does not match the approved workflow role.`, 503, { binding, modelId, allowed });
  }
  return modelId;
}

function requireAiExecutionEnabled(env, options = {}) {
  if (env?.WORKFLOW_AI_EXECUTION_ENABLED === 'true') return 'general';
  if (env?.WORKFLOW_PILOT_EXECUTION_ENABLED === 'true' && options?.pilotContext) return 'pilot';
  throw new WorkflowProviderError('ai_execution_disabled', 'Workflow AI execution is disabled. Provider credentials alone never enable paid calls.', 503);
}

function fetchImpl(options) {
  return typeof options?.fetchImpl === 'function' ? options.fetchImpl : fetch;
}

function boundedGetAttempts(options) {
  const value = Number(options?.maxGetAttempts ?? 2);
  return Number.isInteger(value) ? Math.min(3, Math.max(1, value)) : 2;
}

async function backoff(attempt, options) {
  if (typeof options?.sleepImpl === 'function') return options.sleepImpl(150 * (2 ** attempt));
  return new Promise((resolve) => setTimeout(resolve, 150 * (2 ** attempt)));
}

async function openRouterGet(url, apiKey, maxBytes, options) {
  const attempts = boundedGetAttempts(options), implementation = fetchImpl(options);
  const attemptTimeoutMs = Math.max(5_000, Math.floor(30_000 / attempts));
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const result = await fetchAndReadWithTimeout(url, {
        method: 'GET', headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' }
      }, attemptTimeoutMs, maxBytes, implementation);
      const transient = [408, 429].includes(result.response.status) || result.response.status >= 500;
      if (!transient || attempt === attempts - 1) return result;
    } catch (error) {
      const transient = ['integration_timeout', 'integration_unreachable'].includes(error?.code);
      if (!transient || attempt === attempts - 1) {
        if (error instanceof IntegrationError) {
          throw new WorkflowProviderError(error.code || 'openrouter_get_unavailable', error.message || 'OpenRouter metadata GET failed.', error.status || 502, error.details);
        }
        throw error;
      }
    }
    await backoff(attempt, options);
  }
  throw new WorkflowProviderError('openrouter_get_unavailable', 'OpenRouter metadata GET failed.', 502);
}

async function lookupOpenRouterGeneration(apiKey, providerRunId, options = {}) {
  if (!providerRunId || !/^[a-zA-Z0-9._:-]{4,160}$/u.test(providerRunId)) return null;
  const url = `${OPENROUTER_GENERATION_URL}?id=${encodeURIComponent(providerRunId)}`;
  const delays = [0, 2_500, 3_000, 4_000, 4_000];
  for (let attempt = 0; attempt < delays.length; attempt += 1) {
    if (delays[attempt] > 0) {
      if (typeof options?.sleepImpl === 'function') await options.sleepImpl(delays[attempt]);
      else await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
    try {
      const { response, bytes } = await fetchAndReadWithTimeout(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' }
      }, 8_000, MAX_PROVIDER_RESPONSE_BYTES, fetchImpl(options));
      if (response.status === 404 || response.status === 429) continue;
      if (!response.ok) return null;
      const data = decodeJson(bytes, 'openrouter_generation_invalid')?.data;
      if (data && typeof data === 'object') return data;
    } catch { return null; }
  }
  return null;
}

function decodeJson(bytes, code = 'provider_invalid_response') {
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new WorkflowProviderError(code, 'Provider returned invalid JSON.', 502);
  }
}

async function openRouterCatalog(env, options = {}) {
  const apiKey = requiredEnv(env, 'OPENROUTER_API_KEY', 16);
  const { response, bytes } = await openRouterGet(OPENROUTER_MODELS_URL, apiKey, MAX_CATALOG_RESPONSE_BYTES, options);
  if (!response.ok) throw new WorkflowProviderError('openrouter_catalog_failed', `OpenRouter catalog returned HTTP ${response.status}.`, 502);
  const payload = decodeJson(bytes, 'openrouter_catalog_invalid');
  if (!Array.isArray(payload?.data)) throw new WorkflowProviderError('openrouter_catalog_invalid', 'OpenRouter catalog omitted data.', 502);
  return payload.data;
}

function safeNumber(value) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function pilotBillingMode(env = {}) {
  return env.WORKFLOW_PILOT_BILLING_MODE === PILOT_BILLING_MODES.openrouterCredits
    ? PILOT_BILLING_MODES.openrouterCredits
    : PILOT_BILLING_MODES.strict;
}

export async function openRouterPilotKeyStatus(env, options = {}) {
  const apiKey = requiredEnv(env, 'OPENROUTER_API_KEY', 16);
  const { response, bytes } = await openRouterGet(OPENROUTER_KEY_URL, apiKey, MAX_PROVIDER_RESPONSE_BYTES, options);
  if (!response.ok) throw new WorkflowProviderError('openrouter_key_status_failed', `OpenRouter key status returned HTTP ${response.status}.`, 502);
  const payload = decodeJson(bytes, 'openrouter_key_status_invalid')?.data;
  const limitUsd = safeNumber(payload?.limit);
  const remainingUsd = safeNumber(payload?.limit_remaining);
  const rawReset = payload?.limit_reset;
  const reset = rawReset === null ? null : ['daily', 'weekly', 'monthly'].includes(rawReset) ? rawReset : 'unknown';
  const includesByok = payload?.include_byok_in_limit === true;
  const creditCapReady = limitUsd !== null && limitUsd > 0 && limitUsd <= PILOT_MAX_USD
    && remainingUsd !== null && remainingUsd > 0 && remainingUsd <= PILOT_MAX_USD && reset === null;
  const hardCapReady = creditCapReady && includesByok;
  const billingMode = pilotBillingMode(env);
  const budgetReady = billingMode === PILOT_BILLING_MODES.openrouterCredits ? creditCapReady : hardCapReady;
  return {
    limitUsd,
    remainingUsd,
    reset,
    includesByok,
    creditCapReady,
    hardCapReady,
    billingMode,
    budgetReady,
    byokAccountVerified: false,
    routeVerification: billingMode === PILOT_BILLING_MODES.openrouterCredits ? 'post_response' : 'budget_includes_byok'
  };
}

async function requireCatalogModel(modelId, env, options, { imageInput = false, authoring = false } = {}) {
  if (!modelId) throw new WorkflowProviderError('provider_not_configured', 'Workflow model ID is not configured.', 503);
  if (authoring && !PROMPT_AUTHOR_MODELS.has(modelId)) {
    throw new WorkflowProviderError('prompt_author_model_not_approved', 'Prompt author model must be an approved Opus or Sol mapping.', 503, { requestedModelId: modelId });
  }
  const catalog = await openRouterCatalog(env, options);
  const model = catalog.find((item) => item?.id === modelId);
  if (!model) throw new WorkflowProviderError('model_unavailable', 'Configured model ID is absent from the runtime OpenRouter catalog.', 503, { requestedModelId: modelId });
  const inputModalities = model.architecture?.input_modalities ?? model.architecture?.modality ?? [];
  if (imageInput && !String(Array.isArray(inputModalities) ? inputModalities.join(',') : inputModalities).toLowerCase().includes('image')) {
    throw new WorkflowProviderError('model_capability_missing', 'Configured analysis model does not advertise image input.', 503, { requestedModelId: modelId });
  }
  return model;
}

function messageContent(payload) {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((item) => typeof item === 'string' ? item : item?.text || '').join('');
  return '';
}

function parseModelJson(text) {
  const raw = String(text || '').trim();
  const stripped = raw.replace(/^```(?:json)?\s*/iu, '').replace(/\s*```$/u, '').trim();
  try { return JSON.parse(stripped); } catch { /* try fenced or braced extraction */ }
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/iu);
  if (fenced?.[1]) {
    try { return JSON.parse(fenced[1].trim()); } catch { /* continue */ }
  }
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try { return JSON.parse(raw.slice(firstBrace, lastBrace + 1)); } catch { /* fall through */ }
  }
  throw new WorkflowProviderError('model_output_invalid', 'Model did not return the required JSON object.', 502);
}

async function throwBudgetReconciling(reservation, reason, env, settlement = {}) {
  if (reservation?.autopilotReservationId) {
    try { await holdAutopilotBudget(reservation.autopilotReservationId, reason, settlement, env); } catch { /* primary pilot hold still runs */ }
  }
  if (reservation) await holdPilotBudget(reservation.id, reason, settlement, env);
  throw new WorkflowProviderError(
    'budget_reconciling',
    'The paid provider outcome requires manual budget reconciliation before any further request.',
    409,
    { retryable: false, resumeSameRun: false, reservationState: 'held' }
  );
}

function throwPaidStageLocked(error, options) {
  if (!options?.pilotContext) throw error;
  throw new WorkflowProviderError(
    'paid_stage_locked',
    'The provider cost was recorded, but this stage output failed validation. Automatic paid retry is disabled; replace the stage through the reviewed import path.',
    409,
    { retryable: false, resumeSameRun: false, manualImportRequired: true, validationCode: String(error?.code || 'stage_output_invalid').slice(0, 80) }
  );
}

function catalogPrice(catalogModel, field) {
  const price = safeNumber(catalogModel?.pricing?.[field]);
  if (price === null || price <= 0) throw new WorkflowProviderError('pilot_pricing_unavailable', `OpenRouter catalog omitted a usable ${field} price.`, 503);
  return price;
}

function messagesWithoutImageTransport(messages) {
  return messages.map((message) => ({
    ...message,
    content: Array.isArray(message?.content)
      ? message.content.map((item) => item?.type === 'image_url'
        ? { ...item, image_url: { ...(item.image_url || {}), url: '[bounded-image-input]' } }
        : item)
      : message?.content
  }));
}

function estimatePilotCall({ stage, requestBody, catalogModel, imageInput, webSearch }) {
  const maxOutputTokens = PILOT_STAGE_OUTPUT_TOKENS[stage];
  const contextLength = Number(catalogModel?.context_length);
  if (!Number.isInteger(maxOutputTokens) || !Number.isFinite(contextLength) || contextLength <= maxOutputTokens) {
    throw new WorkflowProviderError('pilot_pricing_unavailable', 'Model context or stage output limit is unavailable.', 503);
  }
  const promptPrice = catalogPrice(catalogModel, 'prompt');
  const completionPrice = catalogPrice(catalogModel, 'completion');
  const requestBytes = new TextEncoder().encode(JSON.stringify(messagesWithoutImageTransport(requestBody.messages))).byteLength;
  const imageCount = imageInput ? requestBody.messages.flatMap((message) => Array.isArray(message.content) ? message.content : []).filter((item) => item?.type === 'image_url').length : 0;
  let inputTokens = requestBytes + PILOT_REQUEST_OVERHEAD_TOKENS + imageCount * PILOT_IMAGE_TOKEN_ALLOWANCE;
  // Search-result excerpts are server-injected. Reserving the entire remaining
  // context is intentionally conservative and avoids guessing their token size.
  if (webSearch) inputTokens = contextLength - maxOutputTokens;
  if (inputTokens + maxOutputTokens > contextLength) throw new WorkflowProviderError('pilot_context_exceeded', 'The bounded request can exceed the model context.', 413);
  const webCost = webSearch ? Math.max(safeNumber(catalogModel?.pricing?.web_search) || 0, PILOT_WEB_SEARCH_ALLOWANCE_USD) : 0;
  const cacheWriteMultiplier = conservativeCacheWriteMultiplier(catalogModel.id || requestBody.model || '', requestBody);
  const estimatedUsd = inputTokens * promptPrice * cacheWriteMultiplier + maxOutputTokens * completionPrice + webCost;
  if (!Number.isFinite(estimatedUsd) || estimatedUsd <= 0 || estimatedUsd > PILOT_MAX_USD) {
    throw new WorkflowProviderError('pilot_call_exceeds_budget', 'This call cannot fit inside the USD 2 pilot envelope.', 409);
  }
  return { estimatedUsd, inputTokens, imageCount, maxOutputTokens, promptPrice, completionPrice, cacheWriteMultiplier };
}

function extractCitations(payload) {
  const message = payload?.choices?.[0]?.message || {};
  const candidates = [...(Array.isArray(message.annotations) ? message.annotations : []), ...(Array.isArray(message.citations) ? message.citations : [])];
  const citations = [];
  for (const item of candidates) {
    const citation = item?.url_citation || item?.citation || item;
    const rawUrl = typeof citation === 'string' ? citation : citation?.url;
    if (typeof rawUrl !== 'string') continue;
    try {
      const url = new URL(rawUrl);
      if (url.protocol !== 'https:' || url.username || url.password) continue;
      const rawTitle = typeof citation?.title === 'string' ? citation.title.trim() : '';
      const rawSnippet = typeof citation?.content === 'string' ? citation.content.trim()
        : typeof citation?.snippet === 'string' ? citation.snippet.trim()
        : typeof citation?.text === 'string' ? citation.text.trim()
        : '';
      citations.push({
        url: url.href,
        title: (rawTitle || url.hostname).slice(0, 500),
        snippet: (rawSnippet || rawTitle || url.href).slice(0, 2_000)
      });
    } catch { /* ignore malformed provider citations */ }
  }
  return [...new Map(citations.map((item) => [item.url, item])).values()];
}

function resolveKieAnthropicModel(modelId, env = {}) {
  const override = typeof env?.WORKFLOW_KIE_OPUS_MODEL_ID === 'string' ? env.WORKFLOW_KIE_OPUS_MODEL_ID.trim() : '';
  if (override) return override;
  const bare = String(modelId || '').replace(/^anthropic\//u, '').trim() || 'claude-opus-5-5';
  return bare.replace(/(\d)\.(\d)/gu, '$1-$2');
}

function canonicalAnthropicModelId(rawModel) {
  const cleaned = String(rawModel || '').trim().replace(/^anthropic\//u, '');
  if (!cleaned) return '';
  const dotted = cleaned.replace(/(claude-(?:opus|sonnet|haiku)-\d+)-(\d+)(?:-|$)/u, '$1.$2');
  return `anthropic/${dotted}`;
}

function selectVisionSources(sources, limit = 3) {
  if (!Array.isArray(sources) || sources.length <= limit) return Array.isArray(sources) ? sources : [];
  const picked = [];
  const firstProduct = sources.find((s) => s?.kind === 'product');
  const firstPackaging = sources.find((s) => s?.kind === 'packaging');
  if (firstProduct) picked.push(firstProduct);
  if (firstPackaging && !picked.includes(firstPackaging)) picked.push(firstPackaging);
  for (const s of sources) {
    if (picked.length >= limit) break;
    if (!picked.includes(s)) picked.push(s);
  }
  return picked;
}

function toAnthropicContentBlocks(content) {
  if (typeof content === 'string') return [{ type: 'text', text: content }];
  if (!Array.isArray(content)) return [{ type: 'text', text: JSON.stringify(content ?? '') }];
  const blocks = [];
  for (const item of content) {
    if (!item || typeof item !== 'object') continue;
    if (item.type === 'text' && typeof item.text === 'string') {
      blocks.push({ type: 'text', text: item.text });
    } else if (item.type === 'image_url' && typeof item.image_url?.url === 'string') {
      const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/u.exec(item.image_url.url.trim());
      if (m) {
        blocks.push({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } });
      }
    }
  }
  return blocks.length ? blocks : [{ type: 'text', text: '' }];
}

function extractAnthropicText(payload) {
  if (!Array.isArray(payload?.content)) return '';
  return payload.content
    .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
    .trim();
}

async function callKieAnthropicJson({ modelId, stage, system, content, authoring = false, schemaContract = null }, env, options = {}) {
  const apiKey = requiredEnv(env, 'KIE_API_KEY', 16);
  const executionMode = requireAiExecutionEnabled(env, options);
  const kieModelId = resolveKieAnthropicModel(modelId, env);
  const stableSystem = `${buildStableSystemPrompt({ stage, instruction: system, schemaContract })}\nCRITICAL OUTPUT FORMAT: Respond with ONLY one valid JSON object starting with { and ending with }. No prose, no commentary, no markdown fences.`;
  const maxTokens = Math.max(PILOT_STAGE_OUTPUT_TOKENS[stage] || 4_096, 4_096);
  const requestBody = {
    model: kieModelId,
    max_tokens: maxTokens,
    temperature: 0.2,
    system: [{ type: 'text', text: stableSystem, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: toAnthropicContentBlocks(content) }]
  };

  let reservation = null;
  if (executionMode === 'pilot') {
    const conservativeEstimateUsd = stage === 'prompts' ? 0.65 : 0.25;
    let autopilotReservation = null;
    if (options.autopilotContext) {
      try {
        autopilotReservation = await reserveAutopilotBudget({ runId: options.autopilotContext.runId, stepKey: `workflow:${stage}`, amountUsd: conservativeEstimateUsd }, env);
      } catch (error) {
        if (error instanceof AutopilotBudgetError) throw new WorkflowProviderError(error.code, error.message, error.status, error.details);
        throw error;
      }
    }
    try {
      reservation = await reservePilotBudget({ ...options.pilotContext, stage, modelId, amountUsd: conservativeEstimateUsd }, env);
      if (autopilotReservation) reservation.autopilotReservationId = autopilotReservation.id;
    } catch (error) {
      if (autopilotReservation) await releaseAutopilotBudget(autopilotReservation.id, 'pilot_reservation_rejected', env);
      if (error instanceof PilotBudgetError) throw new WorkflowProviderError(error.code, error.message, error.status, error.details);
      throw error;
    }
    if (options.autopilotContext) {
      const spendable = await env.AUTH_DB.prepare("SELECT id FROM autopilot_runs WHERE id=? AND status IN ('queued','running') AND cancel_requested=0").bind(options.autopilotContext.runId).first();
      if (!spendable) {
        await releasePilotBudget(reservation.id, 'autopilot_cancelled_before_submit', env);
        if (autopilotReservation) await releaseAutopilotBudget(autopilotReservation.id, 'autopilot_cancelled_before_submit', env);
        throw new WorkflowProviderError('autopilot_cancelled_before_submit', 'Autopilot was cancelled before the provider request.', 409);
      }
    }
  }

  let response, bytes;
  try {
    ({ response, bytes } = await fetchAndReadWithTimeout(KIE_ANTHROPIC_MESSAGES_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'anthropic-version': KIE_ANTHROPIC_VERSION,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(requestBody)
    }, 120_000, MAX_PROVIDER_RESPONSE_BYTES, fetchImpl(options)));
  } catch (error) {
    if (reservation) await throwBudgetReconciling(reservation, 'provider_outcome_uncertain', env);
    throw error;
  }
  if (!response.ok) {
    let providerMsg = '';
    try {
      const errBody = JSON.parse(new TextDecoder('utf-8', { fatal: false }).decode(bytes));
      providerMsg = String(errBody?.error?.message || errBody?.message || errBody?.msg || '').replace(/sk-[A-Za-z0-9_-]+/g, '[redacted]').slice(0, 200);
    } catch { /* ignore non-JSON error body */ }
    const definiteClientReject = [400, 401, 402, 403, 404, 422, 429].includes(response.status);
    if (reservation) {
      if (definiteClientReject) {
        try { await releasePilotBudget(reservation.id, `kie_http_${response.status}`, env); } catch {}
        if (reservation.autopilotReservationId) {
          try { await releaseAutopilotBudget(reservation.autopilotReservationId, `kie_http_${response.status}`, env); } catch {}
        }
      } else {
        await throwBudgetReconciling(reservation, `provider_http_${response.status}`, env);
      }
    }
    throw new WorkflowProviderError(
      'kie_request_failed',
      `KIE.ai returned HTTP ${response.status}${providerMsg ? `: ${providerMsg}` : '.'}`,
      response.status === 429 ? 503 : 502,
      { provider: 'kie', httpStatus: response.status, requestedModel: kieModelId, ...(providerMsg ? { providerMsg } : {}) }
    );
  }
  let payload;
  try { payload = decodeJson(bytes, 'kie_invalid_response'); }
  catch (error) {
    if (reservation) await throwBudgetReconciling(reservation, 'provider_response_invalid', env);
    throw error;
  }
  const rawModel = typeof payload?.model === 'string' ? payload.model.trim() : '';
  const providerRunId = typeof payload?.id === 'string' ? payload.id.trim() : '';
  const actualModelId = canonicalAnthropicModelId(rawModel);
  const reportedCost = safeNumber(payload?.usage?.cost ?? payload?.usage?.total_cost);
  const inputToks = safeNumber(payload?.usage?.input_tokens) || 0;
  const outputToks = safeNumber(payload?.usage?.output_tokens) || 0;
  const settledUsd = reportedCost !== null ? reportedCost : Number((((inputToks * 5) + (outputToks * 25)) / 1_000_000).toFixed(6));
  if (!actualModelId || !providerRunId) {
    if (reservation) await throwBudgetReconciling(reservation, 'provider_provenance_missing', env, { actualUsd: settledUsd, providerRunId });
    throw new WorkflowProviderError('kie_provenance_missing', 'KIE.ai omitted actual model or message ID.', 502);
  }
  if (authoring && !PROMPT_AUTHOR_MODELS.has(actualModelId) && actualModelId !== modelId) {
    if (reservation) await throwBudgetReconciling(reservation, 'provider_model_mismatch', env, { actualUsd: settledUsd, providerRunId });
    throw new WorkflowProviderError('prompt_author_model_mismatch', 'Actual KIE.ai model is outside the approved Opus family.', 502, { requestedModelId: modelId, actualModelId });
  }
  if (reservation) {
    try {
      if (reservation.autopilotReservationId) await commitAutopilotBudget(reservation.autopilotReservationId, { actualUsd: settledUsd, providerRunId }, env);
      await commitPilotBudget(reservation.id, { actualUsd: settledUsd, providerRunId }, env);
    } catch {
      await throwBudgetReconciling(reservation, 'settlement_failed', env, { actualUsd: settledUsd, providerRunId });
    }
  }
  let output;
  try { output = parseModelJson(extractAnthropicText(payload)); }
  catch (error) { throwPaidStageLocked(error, options); }
  return {
    output,
    citations: [],
    provenance: {
      origin: 'model',
      provider: 'kie',
      endpoint: KIE_ANTHROPIC_MESSAGES_URL,
      requestedModelId: modelId,
      actualModelId,
      providerRunId,
      billingMode: 'kie_credits',
      isByok: false,
      verificationStatus: 'actual_invocation_verified',
      usage: sanitizeProviderUsage({
        prompt_tokens: inputToks,
        completion_tokens: outputToks,
        cost: settledUsd
      })
    }
  };
}

async function callOpenRouterJson({ modelId, stage, system, content, imageInput = false, authoring = false, webSearch = false, schemaContract = null }, env, options = {}) {
  if (String(env?.WORKFLOW_OPUS_PROVIDER || '').trim().toLowerCase() === 'kie' && String(modelId || '').startsWith('anthropic/') && !webSearch) {
    return callKieAnthropicJson({ modelId, stage, system, content, imageInput, authoring, schemaContract }, env, options);
  }
  const apiKey = requiredEnv(env, 'OPENROUTER_API_KEY', 16);
  const catalogModel = await requireCatalogModel(modelId, env, options, { imageInput, authoring });
  const supported = Array.isArray(catalogModel.supported_parameters) ? catalogModel.supported_parameters : [];
  const stableSystem = buildStableSystemPrompt({ stage, instruction: system, schemaContract });
  let requestBody = {
    model: modelId,
    messages: [{ role: 'system', content: stableSystem }, { role: 'user', content }],
    usage: { include: true }
  };
  if (supported.includes('temperature')) requestBody.temperature = 0.2;
  if (supported.includes('response_format')) requestBody.response_format = { type: 'json_object' };
  if (webSearch) {
    if (!supported.includes('tools')) throw new WorkflowProviderError('model_capability_missing', 'Configured research model does not advertise tool use.', 503, { requestedModelId: modelId });
    requestBody.tools = [{ type: 'openrouter:web_search', parameters: { engine: 'exa', max_uses: 1, max_results: 3, max_total_results: 3 } }];
    requestBody.max_tool_calls = 1;
  }
  const promptCaching = applyOpenRouterPromptCaching({ modelId, requestBody, stablePrefix: stableSystem, options });
  requestBody = promptCaching.requestBody;

  const executionMode = requireAiExecutionEnabled(env, options);
  let reservation = null;
  if (executionMode === 'pilot') {
    const tokenLimitField = supported.includes('max_completion_tokens') ? 'max_completion_tokens' : supported.includes('max_tokens') ? 'max_tokens' : null;
    if (!tokenLimitField) {
      throw new WorkflowProviderError('model_capability_missing', 'Configured model does not advertise an output token limit required by the pilot cap.', 503, { requestedModelId: modelId });
    }
    const estimate = estimatePilotCall({ stage, requestBody, catalogModel, imageInput, webSearch });
    requestBody[tokenLimitField] = estimate.maxOutputTokens;
    requestBody.provider = {
      allow_fallbacks: false,
      require_parameters: true,
      max_price: { prompt: estimate.promptPrice * 1_000_000, completion: estimate.completionPrice * 1_000_000 }
    };
    let autopilotReservation=null;
    if(options.autopilotContext){
      try{autopilotReservation=await reserveAutopilotBudget({runId:options.autopilotContext.runId,stepKey:`workflow:${stage}`,amountUsd:estimate.estimatedUsd},env);}
      catch(error){if(error instanceof AutopilotBudgetError)throw new WorkflowProviderError(error.code,error.message,error.status,error.details);throw error;}
    }
    let keyStatus;
    try {
      keyStatus = await openRouterPilotKeyStatus(env, options);
    } catch (error) {
      if (autopilotReservation) await releaseAutopilotBudget(autopilotReservation.id, 'pilot_key_preflight_failed', env);
      throw error;
    }
    if (!keyStatus.budgetReady || keyStatus.remainingUsd < estimate.estimatedUsd) {
      if(autopilotReservation)await releaseAutopilotBudget(autopilotReservation.id,'pilot_key_cap_unavailable',env);
      const requirement = keyStatus.billingMode === PILOT_BILLING_MODES.openrouterCredits
        ? 'OpenRouter key must have a non-resetting OpenRouter-credit limit of at most USD 2 and enough remaining allowance.'
        : 'OpenRouter key must have a non-resetting total limit of at most USD 2, include BYOK usage, and have enough remaining allowance.';
      throw new WorkflowProviderError('openrouter_pilot_key_cap_required', requirement, 503, { keyStatus });
    }
    try {
      reservation = await reservePilotBudget({ ...options.pilotContext, stage, modelId, amountUsd: estimate.estimatedUsd }, env);
      if(autopilotReservation)reservation.autopilotReservationId=autopilotReservation.id;
    } catch (error) {
      if(autopilotReservation)await releaseAutopilotBudget(autopilotReservation.id,'pilot_reservation_rejected',env);
      if (error instanceof PilotBudgetError) throw new WorkflowProviderError(error.code, error.message, error.status, error.details);
      throw error;
    }
    if (options.autopilotContext) {
      const spendable = await env.AUTH_DB.prepare("SELECT id FROM autopilot_runs WHERE id=? AND status IN ('queued','running') AND cancel_requested=0").bind(options.autopilotContext.runId).first();
      if (!spendable) {
        await releasePilotBudget(reservation.id, 'autopilot_cancelled_before_submit', env);
        if (autopilotReservation) await releaseAutopilotBudget(autopilotReservation.id, 'autopilot_cancelled_before_submit', env);
        throw new WorkflowProviderError('autopilot_cancelled_before_submit', 'Autopilot was cancelled before the provider request.', 409);
      }
    }
  }

  let response, bytes;
  try {
    ({ response, bytes } = await fetchAndReadWithTimeout(OPENROUTER_CHAT_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(requestBody)
    }, 60_000, MAX_PROVIDER_RESPONSE_BYTES, fetchImpl(options)));
  } catch (error) {
    if (reservation) await throwBudgetReconciling(reservation, 'provider_outcome_uncertain', env);
    throw error;
  }
  if (!response.ok) {
    if (reservation) await throwBudgetReconciling(reservation, 'provider_http_error', env);
    throw new WorkflowProviderError('openrouter_request_failed', `OpenRouter returned HTTP ${response.status}.`, response.status === 429 ? 503 : 502);
  }
  let payload;
  try { payload = decodeJson(bytes, 'openrouter_invalid_response'); }
  catch (error) {
    if (reservation) await throwBudgetReconciling(reservation, 'provider_response_invalid', env);
    throw error;
  }
  const actualModelId = typeof payload?.model === 'string' ? payload.model : '';
  const providerRunId = typeof payload?.id === 'string' ? payload.id : '';
  const reportedCost = safeNumber(payload?.usage?.cost ?? payload?.usage?.total_cost);
  const knownSettlement = { actualUsd: reportedCost, providerRunId };
  if (!actualModelId || !providerRunId) {
    if (reservation) await throwBudgetReconciling(reservation, 'provider_provenance_missing', env, knownSettlement);
    throw new WorkflowProviderError('openrouter_provenance_missing', 'OpenRouter omitted actual model or run ID.', 502);
  }
  if (actualModelId !== modelId) {
    if (reservation) await throwBudgetReconciling(reservation, 'provider_model_mismatch', env, knownSettlement);
    throw new WorkflowProviderError(authoring ? 'prompt_author_model_mismatch' : 'model_execution_mismatch', 'Actual model does not match the approved configured model.', 502, { requestedModelId: modelId, actualModelId });
  }
  if (authoring && !PROMPT_AUTHOR_MODELS.has(actualModelId)) {
    if (reservation) await throwBudgetReconciling(reservation, 'provider_model_mismatch', env, knownSettlement);
    throw new WorkflowProviderError('prompt_author_model_mismatch', 'Actual prompt author is outside the approved model family.', 502, { requestedModelId: modelId, actualModelId });
  }
  let responseIsByok = payload?.usage?.is_byok;
  let effectiveCost = reportedCost;
  let genData = null;
  if (reservation && pilotBillingMode(env) === PILOT_BILLING_MODES.openrouterCredits && responseIsByok === undefined) {
    genData = await lookupOpenRouterGeneration(apiKey, providerRunId, options);
    if (typeof genData?.is_byok === 'boolean') responseIsByok = genData.is_byok;
    if (effectiveCost === null) effectiveCost = safeNumber(genData?.total_cost);
  }
  const settledKnown = { actualUsd: effectiveCost, providerRunId };
  if (reservation && pilotBillingMode(env) === PILOT_BILLING_MODES.openrouterCredits && responseIsByok !== false) {
    await throwBudgetReconciling(reservation, responseIsByok === true ? 'byok_route_used' : 'byok_route_unverified', env, settledKnown);
  }
  const extractedCitations = extractCitations(payload);
  const rawSearchReqs = payload?.usage?.server_tool_use?.web_search_requests;
  const genSearchResults = safeNumber(genData?.num_search_results);
  const webSearchVerified = Number(rawSearchReqs) === 1
    || (rawSearchReqs === undefined && ((genSearchResults !== null && genSearchResults >= 1 && genSearchResults <= 5) || (extractedCitations.length >= 1 && extractedCitations.length <= 5)));
  if (webSearch && !webSearchVerified) {
    if (reservation) await throwBudgetReconciling(reservation, 'web_search_usage_unverified', env, settledKnown);
    throw new WorkflowProviderError('web_search_usage_unverified', 'OpenRouter did not confirm exactly one bounded web-search request.', 502);
  }
  if (reservation) {
    if (effectiveCost === null) {
      await throwBudgetReconciling(reservation, 'provider_usage_missing', env, settledKnown);
    }
    try {
      if(reservation.autopilotReservationId)await commitAutopilotBudget(reservation.autopilotReservationId,{actualUsd:effectiveCost,providerRunId},env);
      await commitPilotBudget(reservation.id, { actualUsd: effectiveCost, providerRunId }, env);
    } catch (error) {
      await throwBudgetReconciling(reservation, 'settlement_failed', env, settledKnown);
    }
  }
  let output;
  try { output = parseModelJson(messageContent(payload)); }
  catch (error) { throwPaidStageLocked(error, options); }
  return {
    output,
    citations: extractCitations(payload),
    provenance: {
      origin: 'model',
      provider: 'openrouter',
      requestedModelId: modelId,
      actualModelId,
      providerRunId,
      billingMode: pilotBillingMode(env),
      isByok: responseIsByok === true ? true : responseIsByok === false ? false : null,
      verificationStatus: 'actual_invocation_verified',
      promptPolicy: promptCaching.cachePolicy,
      cacheUsage: cacheUsageMetrics(payload?.usage, payload),
      raw: { id: payload.id, model: payload.model, provider: payload.provider ?? null, usage: sanitizeProviderUsage(payload?.usage, payload) }
    }
  };
}

function nonEmptyArray(value, field) {
  if (!Array.isArray(value) || value.length === 0) throw new WorkflowProviderError('model_output_invalid', `${field} must be a non-empty array.`, 502);
}

function validateAnalysis(rawOutput) {
  let output = rawOutput;
  if (output && typeof output === 'object' && !Array.isArray(output) && !output.productName && output.analysis && typeof output.analysis === 'object') {
    output = output.analysis;
  }
  if (!output || typeof output !== 'object') throw new WorkflowProviderError('model_output_invalid', 'Analysis output must be an object.', 502);
  if (typeof output.productName === 'string' && output.productName.trim().length > 200) output = { ...output, productName: output.productName.trim().slice(0, 200) };
  if (typeof output.category === 'string' && output.category.trim().length > 200) output = { ...output, category: output.category.trim().slice(0, 200) };
  if (Array.isArray(output.unknowns) && output.unknowns.length === 0) {
    output = { ...output, unknowns: ['Chưa ghi nhận thêm điểm chưa rõ ngoài dữ liệu ảnh nguồn hiện tại.'] };
  }
  boundedString(output.productName, 'productName', 200);
  boundedString(output.category, 'category', 200);
  for (const field of ['observedFeatures', 'targetHypotheses', 'painPoints', 'useCases', 'unknowns']) nonEmptyArray(output[field], field);
  for (const field of ['observedFeatures', 'targetHypotheses', 'painPoints', 'useCases', 'unknowns']) boundedArray(output[field], field, 50);
  return output;
}

function validDate(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function boundedString(value, field, maximum = 2_000) {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) throw new WorkflowProviderError('model_output_invalid', `${field} must be non-empty text up to ${maximum} characters.`, 502);
}

function boundedArray(value, field, maximumItems) {
  if (value.length > maximumItems) throw new WorkflowProviderError('model_output_invalid', `${field} exceeds ${maximumItems} items.`, 502);
  for (const [index, item] of value.entries()) {
    if (typeof item === 'string') boundedString(item, `${field}[${index}]`);
    else if (!item || typeof item !== 'object' || JSON.stringify(item).length > 8_000) throw new WorkflowProviderError('model_output_invalid', `${field}[${index}] is invalid or too large.`, 502);
  }
}

function validateCitedItems(items, field, evidenceIds) {
  nonEmptyArray(items, field);
  boundedArray(items, field, 50);
  for (const [index, item] of items.entries()) {
    if (!item || typeof item.statement !== 'string' || !item.statement.trim()) throw new WorkflowProviderError('model_output_invalid', `${field}[${index}].statement is required.`, 502);
    if (!Array.isArray(item.evidenceRefs) || item.evidenceRefs.length === 0 || item.evidenceRefs.some((id) => !evidenceIds.has(id))) {
      throw new WorkflowProviderError('uncited_research_output', `${field}[${index}] must cite returned research evidence IDs.`, 502);
    }
  }
}

export async function analyzeProduct({ project, sources }, env, options = {}) {
  requireAiExecutionEnabled(env, options);
  if (!Array.isArray(sources) || sources.length === 0) throw new WorkflowProviderError('source_required', 'At least one product or packaging image is required.', 409);
  const modelId = requiredStageModel(env, 'analyze');
  const context = boundedStageContext('analyze', { project });
  const content = [{ type: 'text', text: `Analyze only visible product evidence. Context: ${JSON.stringify(context)}. Creative objective: ${JSON.stringify(options.autopilotDirective||null)}. Return JSON keys productName, category, observedFeatures, usageErgonomics (object with primaryGripZone, workingContactFace, nonWorkingFace, forbiddenGrips), targetHypotheses, painPoints, useCases, unknowns. Carefully inspect where a human hand is designed to grip the product (e.g. anti-slip wrap, handle tail, trigger, insulated ear) and never guess unseen parts. Label inference as hypotheses; never invent claims.` }];
  for (const source of selectVisionSources(sources, 3)) content.push({ type: 'image_url', image_url: { url: source.dataUrl } });
  const result = await callOpenRouterJson({ modelId, stage: 'analyze', imageInput: true, system: 'You are an evidence-bounded product analyst. Output JSON only.', content }, env, options);
  try { result.output = validateWorkflowStageOutput('analyze', result.output); }
  catch (error) { throwPaidStageLocked(error, options); }
  return result;
}

export async function researchProduct({ project, analysis }, env, options = {}) {
  requireAiExecutionEnabled(env, options);
  const query = `${project.product}; ${analysis.productName || ''}; ${analysis.category || ''}; proper how to use ergonomic grip technique; ${options.autopilotDirective?.goal||''}`.slice(0, 400);
  if (String(env?.WORKFLOW_RESEARCH_PROVIDER || 'JEV').toUpperCase() === 'OPENROUTER') {
    return researchWithOpenRouter({ project, analysis, query }, env, options);
  }
  let jev;
  try {
    jev = await researchWithJev({ projectId: project.id, market: normalizeMarket(project.market), query }, env, { fetchImpl: fetchImpl(options) });
  } catch (error) {
    if (error instanceof IntegrationError) throw new WorkflowProviderError(error.code, error.message, error.status, error.details);
    throw error;
  }
  if (jev.status !== 'complete') throw new WorkflowProviderError('research_pending', 'Jev research is queued; resume after evidence is complete.', 503, { jevRequestId: jev.requestId, jevStatus: jev.status, resumeMode: 'same_project_query' });
  const modelId = requiredStageModel(env, 'research');
  const context = boundedStageContext('research', { project, analysis });
  const result = await callOpenRouterJson({
    modelId, stage: 'research',
    system: 'Synthesize only from supplied dated evidence. You MUST also deep-research and document proper real-world product usage & ergonomic grip (how to hold, contact face, step-by-step posture, and forbidden wrong grips). Output JSON only and cite evidence IDs on every claim.',
    content: JSON.stringify({ ...context, evidence: jev.evidence, required: { keys: ['motivators', 'trends', 'painPoints', 'useCases', 'usageErgonomics'], item: { statement: 'string', evidenceRefs: ['source-id'] }, usageErgonomics: { primaryGripZone: 'exact designed hand grip zone', workingContactFace: 'active surface touching skin/target', nonWorkingFace: 'opposite non-working side', correctUsageSteps: ['step-by-step ergonomic posture & motion'], forbiddenUsageMistakes: ['wrong grips/postures to ban in AI image/video'] } } })
  }, env, options);
  try {
    if (!result.output || typeof result.output !== 'object') throw new WorkflowProviderError('model_output_invalid', 'Research synthesis must be an object.', 502);
    const evidenceIds = new Set(jev.evidence.map((item) => item.id));
    for (const field of ['motivators', 'trends', 'painPoints', 'useCases']) validateCitedItems(result.output[field], field, evidenceIds);
  } catch (error) { throwPaidStageLocked(error, options); }
  const output = {
    output: { retrievedAt: jev.retrievedAt, evidence: jev.evidence, hypotheses: jev.hypotheses, synthesis: result.output, jev: { requestId: jev.requestId, cache: jev.cache, recipe: jev.recipe } },
    provenance: { ...result.provenance, jevRequestId: jev.requestId, jevRetrievedAt: jev.retrievedAt }
  };
  try { output.output = validateWorkflowStageOutput('research', output.output); }
  catch (error) { throwPaidStageLocked(error, options); }
  return output;
}

function validateResearchUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error();
    return url.href;
  } catch {
    throw new WorkflowProviderError('research_evidence_invalid', 'OpenRouter research evidence requires credential-free HTTPS URLs.', 502);
  }
}

function validateResearchOutput(output) {
  if (!output || typeof output !== 'object' || Array.isArray(output)) {
    throw new WorkflowProviderError('model_output_invalid', 'Research output must be an object.', 502);
  }
  if (!validDate(output.retrievedAt)) throw new WorkflowProviderError('research_evidence_invalid', 'Research output requires a valid retrievedAt timestamp.', 502);
  nonEmptyArray(output.evidence, 'evidence');
  boundedArray(output.evidence, 'evidence', 50);
  const evidenceIds = new Set(), evidenceUrls = new Set();
  for (const [index, item] of output.evidence.entries()) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new WorkflowProviderError('research_evidence_invalid', `evidence[${index}] is invalid.`, 502);
    const id = typeof item.id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(item.id) ? item.id : null;
    if (!id || evidenceIds.has(id)) throw new WorkflowProviderError('research_evidence_invalid', `evidence[${index}].id is invalid or duplicated.`, 502);
    const url = validateResearchUrl(item.url);
    if (evidenceUrls.has(url)) throw new WorkflowProviderError('research_evidence_invalid', `evidence[${index}].url is duplicated.`, 502);
    boundedString(item.title, `evidence[${index}].title`, 500);
    boundedString(item.snippet, `evidence[${index}].snippet`, 2_000);
    if (!validDate(item.retrievedAt) || (item.publishedAt !== undefined && !validDate(item.publishedAt))) {
      throw new WorkflowProviderError('research_evidence_invalid', `evidence[${index}] timestamps are invalid.`, 502);
    }
    evidenceIds.add(id); evidenceUrls.add(url);
  }
  if (!output.synthesis || typeof output.synthesis !== 'object' || Array.isArray(output.synthesis)) {
    throw new WorkflowProviderError('model_output_invalid', 'Research synthesis must be an object.', 502);
  }
  for (const field of ['motivators', 'trends', 'painPoints', 'useCases']) validateCitedItems(output.synthesis[field], field, evidenceIds);
  if (!Array.isArray(output.hypotheses)) throw new WorkflowProviderError('model_output_invalid', 'hypotheses must be an array.', 502);
  boundedArray(output.hypotheses, 'hypotheses', 50);
  for (const [index, item] of output.hypotheses.entries()) {
    boundedString(item?.text, `hypotheses[${index}].text`, 800);
    if (!Array.isArray(item.basedOn) || item.basedOn.some((id) => !evidenceIds.has(id))) {
      throw new WorkflowProviderError('uncited_research_output', `hypotheses[${index}] contains an unknown evidence reference.`, 502);
    }
    if (item.status !== 'unverified') throw new WorkflowProviderError('model_output_invalid', `hypotheses[${index}].status must remain unverified.`, 502);
  }
  if (output.openrouter) {
    if (output.openrouter.engine !== 'exa' || Number(output.openrouter.maxToolCalls) !== 1 || Number(output.openrouter.maxResults) > 3) {
      throw new WorkflowProviderError('research_evidence_invalid', 'OpenRouter research bounds are invalid.', 502);
    }
  } else if (output.jev) {
    boundedString(output.jev.requestId, 'jev.requestId', 128);
  } else {
    throw new WorkflowProviderError('research_evidence_invalid', 'Research provider metadata is missing.', 502);
  }
  return output;
}

function validateStrategyOutput(output, research) {
  nonEmptyArray(output?.motivators, 'motivators');
  nonEmptyArray(output?.hooks, 'hooks');
  if (!output?.taste || typeof output.taste !== 'object' || Array.isArray(output.taste)) throw new WorkflowProviderError('model_output_invalid', 'taste must be an object.', 502);
  boundedString(output.taste.direction, 'taste.direction', 2_000);
  boundedArray(output.motivators, 'motivators', 20);
  boundedArray(output.hooks, 'hooks', 50);
  const evidenceIds = new Set((research?.evidence || []).map((item) => item.id));
  for (const field of ['motivators', 'hooks']) {
    for (const [index, item] of output[field].entries()) {
      boundedString(item.statement || item.hook || item.title, `${field}[${index}] statement`, 1_000);
      boundedString(item.strengthRationale, `${field}[${index}].strengthRationale`, 1_500);
      if (field === 'hooks') {
        boundedString(item.painPoint, `${field}[${index}].painPoint`, 1_000);
        boundedString(item.useCase, `${field}[${index}].useCase`, 1_000);
        boundedString(item.testHypothesis, `${field}[${index}].testHypothesis`, 1_500);
      }
      if (!Array.isArray(item.evidenceRefs) || item.evidenceRefs.length === 0 || item.evidenceRefs.some((ref) => !evidenceIds.has(ref))) {
        throw new WorkflowProviderError('uncited_strategy_output', `${field}[${index}] must cite research evidence IDs.`, 502);
      }
    }
  }
  if (JSON.stringify(output.taste).length > 32_000) throw new WorkflowProviderError('model_output_invalid', 'taste is too large.', 502);
  return output;
}

export function validateWorkflowStageOutput(stage, output, context = {}) {
  if (stage === 'analyze') return validateAnalysis(output);
  if (stage === 'research') return validateResearchOutput(output);
  if (stage === 'strategy') return validateStrategyOutput(output, context.research);
  throw new WorkflowProviderError('model_output_invalid', `No semantic validator exists for stage ${stage}.`, 502);
}

async function researchWithOpenRouter({ project, analysis, query }, env, options) {
  const modelId = requiredStageModel(env, 'research');
  const retrievedAt = new Date().toISOString();
  const context = boundedStageContext('research', { project, analysis });
  const result = await callOpenRouterJson({
    modelId,
    stage: 'research',
    webSearch: true,
    system: 'Research current product demand, pain points, motivators, use cases, creative trends, AND mandatory proper real-world product usage & ergonomic grip instructions (exact hand grip zone, contact face, ergonomic posture/motion, and common usage mistakes to ban in AI visuals) with the supplied web-search tool. Output JSON only. Every evidence URL must come from the tool citations. Do not invent publication dates.',
    content: JSON.stringify({
      query,
      market: normalizeMarket(project.market),
      analysis: context.analysis,
      required: {
        evidence: [{ id: 'source-1', url: 'https://cited-source.example/path', sourceType: 'official|search|marketplace|social|forum|video|ads|other' }],
        synthesis: {
          ...Object.fromEntries(['motivators', 'trends', 'painPoints', 'useCases'].map((field) => [field, [{ statement: 'string', evidenceRefs: ['source-1'] }]])),
          usageErgonomics: {
            primaryGripZone: 'exact designed grip zone where hand MUST hold',
            workingContactFace: 'exact working face touching skin/target',
            nonWorkingFace: 'exact opposite non-working face',
            correctUsageSteps: ['step-by-step proper ergonomic posture & movement'],
            forbiddenUsageMistakes: ['wrong grips or awkward postures to ban']
          }
        },
        hypotheses: [{ text: 'string', basedOn: ['source-1'] }]
      }
    })
  }, env, options);
  try {
  if (!result.output || typeof result.output !== 'object') throw new WorkflowProviderError('model_output_invalid', 'OpenRouter research output must be an object.', 502);
  nonEmptyArray(result.output.evidence, 'evidence');
  boundedArray(result.output.evidence, 'evidence', 20);
  if (result.citations.length === 0) throw new WorkflowProviderError('research_citations_missing', 'OpenRouter web search returned no machine-verifiable citations.', 502);
  const citationByUrl = new Map(result.citations.map((item) => [item.url, item]));
  const evidenceIds = new Set();
  const evidence = result.output.evidence.map((item, index) => {
    const id = typeof item?.id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(item.id) ? item.id : `source-${index + 1}`;
    if (evidenceIds.has(id)) throw new WorkflowProviderError('research_evidence_invalid', 'OpenRouter research evidence IDs must be unique.', 502);
    evidenceIds.add(id);
    const url = validateResearchUrl(item?.url);
    const citation = citationByUrl.get(url);
    if (!citation) throw new WorkflowProviderError('research_citation_mismatch', 'Every OpenRouter research URL must match a provider citation.', 502, { evidenceId: id });
    boundedString(citation.title, `citation[${index}].title`, 500);
    boundedString(citation.snippet, `citation[${index}].snippet`, 2_000);
    const sourceType = ['official', 'search', 'marketplace', 'social', 'forum', 'video', 'ads', 'other'].includes(item?.sourceType) ? item.sourceType : 'other';
    return { id, url, title: citation.title, snippet: citation.snippet, sourceType, retrievedAt };
  });
  for (const field of ['motivators', 'trends', 'painPoints', 'useCases']) validateCitedItems(result.output.synthesis?.[field], field, evidenceIds);
  const hypotheses = Array.isArray(result.output.hypotheses) ? result.output.hypotheses.slice(0, 50).map((item) => ({ ...item, status: 'unverified' })) : [];
  const output = {
    output: { retrievedAt, evidence, hypotheses, synthesis: result.output.synthesis, openrouter: { engine: 'exa', maxToolCalls: 1, maxResults: 3, citationCount: result.citations.length } },
    provenance: { ...result.provenance, researchProvider: 'openrouter', webSearchEngine: 'exa', webRetrievedAt: retrievedAt }
  };
  output.output = validateWorkflowStageOutput('research', output.output);
  return output;
  } catch (error) { throwPaidStageLocked(error, options); }
}

function normalizeMarket(value) {
  const upper = String(value || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase();
  if (upper === 'VN' || upper.includes('VIET')) return 'VN';
  if (upper === 'US' || upper.includes('UNITED STATES')) return 'US';
  return 'GLOBAL';
}

export async function createStrategy({ project, analysis, research }, env, options = {}) {
  requireAiExecutionEnabled(env, options);
  const modelId = requiredStageModel(env, 'strategy');
  const context = boundedStageContext('strategy', { project, analysis, research });
  const result = await callOpenRouterJson({
    modelId, stage: 'strategy',
    system: 'MANDATORY SKILL: ad-hook-meat-cta-engine@1.1-hub. Create evidence-linked motivators (3 DISTINCT buying motives, never repeat the same motive), taste, and testable hooks across distinct Schwartz awareness tiers (Unaware hooks MUST NOT mention brand name or price) with unique visual families and subtitles (never reuse motivator text verbatim across cards). Product truth from real S0 photos AND deep-researched usageErgonomics (exact hand grip zone, contact face, ergonomic posture) are absolute — NEVER invent unverified features or show wrong mid-shaft/awkward product grips. For multi-scene/clone videos, lock 100% character face, hair, outfit & accessory continuity across every scene. For 30s/45s/60s video concepts, plan synchronized 15s continuous segments with locked Continuity Bible + start/end frame anchors. Output JSON only. Do not claim performance.',
    content: JSON.stringify({
      ...context,
      autopilotDirective:options.autopilotDirective||null,
      required: {
        motivators: { type: 'array', item: { statement: 'string', strengthRationale: 'string', evidenceRefs: ['research evidence ID'] } },
        taste: { type: 'object', required: ['direction'] },
        hooks: { type: 'array', item: { title: 'string', painPoint: 'string', useCase: 'string', testHypothesis: 'string', strengthRationale: 'string', evidenceRefs: ['research evidence ID'] } }
      }
    })
  }, env, options);
  try {
  result.output = validateWorkflowStageOutput('strategy', result.output, { research });
  return result;
  } catch (error) { throwPaidStageLocked(error, options); }
}

export async function authorPromptPair({ project, sources, sourceSnapshotId, analysis, research, strategy }, env, options = {}) {
  requireAiExecutionEnabled(env, options);
  const modelId = requiredStageModel(env, 'prompt');
  const promptId = `mp_${crypto.randomUUID().replaceAll('-', '').slice(0, 24)}`;
  const negativePromptId = `np_${crypto.randomUUID().replaceAll('-', '').slice(0, 24)}`;
  const authoredAt = new Date().toISOString();
  const context = boundedStageContext('prompts', { project, sources, sourceSnapshotId, analysis, research, strategy });
  const schemaContract = { megaPrompt: megaPromptSchema, negativePrompt: negativePromptSchema };
  const schemaSummary = Object.fromEntries(Object.entries(schemaContract).map(([name, schema]) => [name, {
    $schema: schema.$schema,
    schemaVersion: schema.properties?.schemaVersion?.const,
    authoritativeLocation: `stable-system-prefix:${name}`
  }]));
  const result = await callOpenRouterJson({
    modelId, stage: 'prompts',
    authoring: true,
    system: 'MANDATORY SKILLS: ad-hook-meat-cta-engine@1.1-hub + product-fidelity-lock (Pass A–E) + 15s Multi-Clip Continuity. Author the canonical Creative Hook Lab megaPrompt and negativePrompt JSON pair. Output exactly {"megaPrompt":{},"negativePrompt":{}}. Bind negativePrompt to exact mega prompt ID and revision. Represent every supplied upload exactly once as productEvidence=true with its exact contentHash, hashStatus="verified_bytes", product uploads kind="product_photo", packaging uploads kind="packaging_photo". Add an exact product_identity or packaging_identity productLock reference to each matching evidenceId. Include explicit single-sided/asymmetric product anatomy, exact head/handle geometry from S0 cutouts, and Pass E functional orientation rules in productLock.geometry and negativePrompt.constraints (for any single-sided/asymmetric product IN USE against skin or a surface: route BACK-FACE + SIDE-PROFILE S0 photos as primary references instead of only front cutouts; state positively that the smooth bare back face is dominant facing the camera at a 3/4 oblique angle WHILE a crisp visible fringe of bristles/working edge + collar presses INWARD against the skin/surface along the contact rim — explicitly forbidding BOTH inverted working-face-to-camera use AND over-corrected paddle look with zero visible working edge; also forbid double-sided bristles, narrow oval drift on circular heads, and unverified detachable seams). Use supplied source hashes and citations only. Obey autopilotDirective exactly: mediaType must match; for video creative.durationS must equal segmentSeconds (<=15s per AI clip; when totalDuration is 30s/45s/60s, write creative.continuityRules locking lighting Kelvin, wardrobe, hand grip, product S0 geometry, and exact end-frame handoff so sequential 15s clips stitch seamlessly). For bath, skincare, or body-care products, compose editorial still-life product-hero or hand-only tactile demonstrations on stone/linen surfaces — never describe bare torso, unclothed skin, or nude shower scenes that trigger image safety filters. No human claim registry is supplied: set approvedClaims=[], every sourceEvidence.reviewStatus="unverified", strategy.hook.claimRefs=[], and every textOverlays array=[]. Never self-approve a claim or evidence item.',
    schemaContract,
    content: JSON.stringify({
      ...context,
      autopilotDirective:options.autopilotDirective||null,
      contract: {
        schemas: {
          megaPrompt: { $schema: schemaSummary.megaPrompt.$schema, properties: { schemaVersion: { const: schemaSummary.megaPrompt.schemaVersion } }, authoritativeLocation: schemaSummary.megaPrompt.authoritativeLocation },
          negativePrompt: { $schema: schemaSummary.negativePrompt.$schema, properties: { schemaVersion: { const: schemaSummary.negativePrompt.schemaVersion } }, authoritativeLocation: schemaSummary.negativePrompt.authoritativeLocation }
        },
        fixed: {
          megaPrompt: { schemaVersion: 'creative-hook-lab.mega-prompt/1.0.0', promptId, revision: 1 },
          negativePrompt: { schemaVersion: 'creative-hook-lab.negative-prompt/1.0.0', negativePromptId, revision: 1, megaPromptId: promptId, megaPromptRevision: 1 },
          provenance: { projectId: project.id, sourceSnapshotId, compilerContract: 'allowlisted-provider-adapter/v1', providerPayloadPolicy: 'compile_known_fields_only' }
        },
        runtimeBoundAfterResponse: ['authorship.modelFamily', 'authorship.authoredAt', 'authorship.verificationStatus', 'authorship.invocationRef']
      }
    })
  }, env, options);
  try {
  if (!result.output?.megaPrompt || !result.output?.negativePrompt) throw new WorkflowProviderError('model_output_invalid', 'Prompt author omitted the canonical pair.', 502);
  const modelFamily = PROMPT_AUTHOR_MODELS.get(result.provenance.actualModelId);
  const authorship = { modelFamily, authoringMode: 'model_authored', authoredAt, verificationStatus: 'actual_invocation_verified', invocationRef: result.provenance.providerRunId };
  result.output.megaPrompt.schemaVersion = 'creative-hook-lab.mega-prompt/1.0.0';
  result.output.megaPrompt.promptId = promptId;
  result.output.megaPrompt.revision = 1;
  result.output.megaPrompt.authorship = { ...authorship };
  result.output.megaPrompt.provenance = { ...(result.output.megaPrompt.provenance || {}), projectId: project.id, sourceSnapshotId, compilerContract: 'allowlisted-provider-adapter/v1', providerPayloadPolicy: 'compile_known_fields_only' };
  result.output.negativePrompt.schemaVersion = 'creative-hook-lab.negative-prompt/1.0.0';
  result.output.negativePrompt.negativePromptId = negativePromptId;
  result.output.negativePrompt.revision = 1;
  result.output.negativePrompt.megaPromptId = promptId;
  result.output.negativePrompt.megaPromptRevision = 1;
  result.output.negativePrompt.mediaType = result.output.megaPrompt.mediaType;
  result.output.negativePrompt.authorship = { ...authorship };
  result.output.negativePrompt.provenance = { ...(result.output.negativePrompt.provenance || {}), projectId: project.id, sourceSnapshotId, compilerContract: 'allowlisted-provider-adapter/v1', providerPayloadPolicy: 'compile_known_fields_only' };
  if(options.autopilotDirective){
    const expected=options.autopilotDirective.mediaType,actual=result.output.megaPrompt.mediaType;
    if(actual!==expected)throw new WorkflowProviderError('prompt_directive_mismatch','Prompt mediaType does not match the confirmed autopilot output.',502,{expected,actual});
    if(expected==='video'&&Number(result.output.megaPrompt.creative?.durationS)!==Number(options.autopilotDirective.segmentSeconds))throw new WorkflowProviderError('prompt_directive_mismatch','Video prompt duration does not match the confirmed autopilot segment.',502,{expectedSeconds:Number(options.autopilotDirective.segmentSeconds),actualSeconds:Number(result.output.megaPrompt.creative?.durationS)});
  }
  return result;
  } catch (error) { throwPaidStageLocked(error, options); }
}

function workflowModel(env, stage) {
  const value = typeof env?.[`WORKFLOW_${stage.toUpperCase()}_MODEL_ID`] === 'string'
    ? env[`WORKFLOW_${stage.toUpperCase()}_MODEL_ID`].trim()
    : '';
  return (STAGE_MODEL_POLICY[stage] || []).includes(value) ? value : null;
}

function mappedMediaModel(env, binding, provider, mediaType) {
  const value = typeof env?.[binding] === 'string' ? env[binding].trim() : '';
  const capability = MEDIA_CAPABILITIES.get(`${provider}:${value}`);
  return capability?.mediaType === mediaType ? value : null;
}

export function workflowProviderReadiness(env = {}) {
  const researchProvider = String(env.WORKFLOW_RESEARCH_PROVIDER || 'JEV').toUpperCase() === 'OPENROUTER' ? 'openrouter' : 'jev';
  const mediaBindings = {
    'fal:image': 'WORKFLOW_FAL_IMAGE_MODEL_ID',
    'fal:video': 'WORKFLOW_FAL_VIDEO_MODEL_ID',
    'replicate:image': 'WORKFLOW_REPLICATE_IMAGE_MODEL_ID',
    'replicate:video': 'WORKFLOW_REPLICATE_VIDEO_MODEL_ID'
  };
  const modelChoices = [...MEDIA_CAPABILITIES.entries()].map(([key, capability]) => {
    const [provider, ...modelParts] = key.split(':');
    const modelId = modelParts.join(':');
    const binding = mediaBindings[`${provider}:${capability.mediaType}`];
    return {
      provider,
      mediaType: capability.mediaType,
      modelId,
      configured: Boolean(binding && env?.[binding] === modelId),
      supported: true,
      executionImplemented: false,
      status: 'planning_only'
    };
  });
  for (const mediaType of ['image', 'video']) modelChoices.push({
    provider: 'openrouter', mediaType, modelId: null, configured: false,
    supported: false, executionImplemented: false, status: 'adapter_not_implemented'
  });
  return {
    executionEnabled: env.WORKFLOW_AI_EXECUTION_ENABLED === 'true',
    pilotExecutionEnabled: env.WORKFLOW_PILOT_EXECUTION_ENABLED === 'true',
    opusProvider: String(env.WORKFLOW_OPUS_PROVIDER || 'openrouter').trim().toLowerCase() === 'kie' ? 'kie' : 'openrouter',
    kie: {
      configured: typeof env.KIE_API_KEY === 'string' && env.KIE_API_KEY.trim().length >= 16,
      endpoint: KIE_ANTHROPIC_MESSAGES_URL,
      opusModel: resolveKieAnthropicModel(workflowModel(env, 'prompt'), env)
    },
    openrouter: {
      configured: typeof env.OPENROUTER_API_KEY === 'string' && env.OPENROUTER_API_KEY.length >= 16,
      billingMode: pilotBillingMode(env),
      models: {
        analyze: workflowModel(env, 'analyze'),
        research: workflowModel(env, 'research'),
        strategy: workflowModel(env, 'strategy'),
        prompts: workflowModel(env, 'prompt')
      },
      modelPolicy: STAGE_MODEL_POLICY,
      policySatisfied: Object.entries(STAGE_MODEL_POLICY).every(([stage, allowed]) => allowed.includes(workflowModel(env, stage))),
      catalogPreflightRequired: true
    },
    jev: {
      configured: typeof env.JEV_RESEARCH_BRIDGE_URL === 'string' && typeof env.JEV_RESEARCH_BRIDGE_TOKEN === 'string',
      datedCitationsRequired: true
    },
    research: {
      provider: researchProvider,
      configured: researchProvider === 'openrouter'
        ? typeof env.OPENROUTER_API_KEY === 'string' && env.OPENROUTER_API_KEY.length >= 16 && Boolean(workflowModel(env, 'research'))
        : typeof env.JEV_RESEARCH_BRIDGE_URL === 'string' && typeof env.JEV_RESEARCH_BRIDGE_TOKEN === 'string',
      webSearchEnabled: researchProvider === 'openrouter'
    },
    media: {
      executionEnabled: env.WORKFLOW_MEDIA_EXECUTION_ENABLED === 'true',
      maxBudgetUsd: finitePositive(env.WORKFLOW_MEDIA_MAX_BUDGET_USD),
      modelChoices,
      mappings: {
        falImage: mappedMediaModel(env, 'WORKFLOW_FAL_IMAGE_MODEL_ID', 'fal', 'image'),
        falVideo: mappedMediaModel(env, 'WORKFLOW_FAL_VIDEO_MODEL_ID', 'fal', 'video'),
        replicateImage: mappedMediaModel(env, 'WORKFLOW_REPLICATE_IMAGE_MODEL_ID', 'replicate', 'image'),
        replicateVideo: mappedMediaModel(env, 'WORKFLOW_REPLICATE_VIDEO_MODEL_ID', 'replicate', 'video')
      }
    }
  };
}

function finitePositive(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function mediaModelEnv(provider, mediaType) {
  return `WORKFLOW_${provider.toUpperCase()}_${mediaType.toUpperCase()}_MODEL_ID`;
}

function compilePromptPair(pair, capability, env) {
  const mega = pair.megaPrompt;
  const creative = mega.creative || {};
  const positiveParts = [
    mega.productLock?.identity,
    mega.strategy?.hook?.promise,
    mega.taste?.direction,
    creative.scene,
    creative.composition,
    creative.camera,
    creative.subjectAction,
    creative.visual,
    creative.action
  ].filter((value) => typeof value === 'string' && value.trim());
  const negatives = pair.negativePrompt.constraints.map((item) => item.instruction);
  const warnings = [];
  if (!capability.negativeChannel) {
    const policy = pair.negativePrompt.policy?.unsupportedHandling;
    if (policy === 'fail_closed') throw new WorkflowProviderError('negative_channel_required', 'Prompt policy requires a provider negative channel.', 422);
    if (policy === 'compile_into_positive_prompt') {
      positiveParts.push(`Hard exclusions: ${negatives.join('; ')}`);
      warnings.push('negative_constraints_compiled_into_positive_prompt');
    } else if (policy === 'omit_and_report') {
      warnings.push(`negative_constraints_omitted:${negatives.length}`);
    } else {
      throw new WorkflowProviderError('negative_policy_invalid', 'Negative prompt unsupportedHandling is invalid.', 422);
    }
  }
  const duration = Number(creative.durationS || 0) || null;
  if (capability.mediaType === 'video' && duration) {
    if (capability.durationPolicy === 'env_preflight') {
      const allowed = String(env.WORKFLOW_OMNI_ALLOWED_DURATIONS || '').split(',').map(Number).filter(Number.isFinite);
      if (!allowed.includes(duration)) throw new WorkflowProviderError('media_capability_unverified', 'Requested Omni duration is absent from WORKFLOW_OMNI_ALLOWED_DURATIONS.', 503, { duration });
    }
    if (capability.minDuration && (duration < capability.minDuration || duration > capability.maxDuration)) {
      throw new WorkflowProviderError('media_capability_mismatch', 'Requested duration is outside the verified model range.', 422, { duration, min: capability.minDuration, max: capability.maxDuration });
    }
  }
  return { prompt: positiveParts.join('\n'), negativePrompt: capability.negativeChannel ? negatives.join('; ') : null, warnings, duration };
}

export function prepareMediaRequest({ provider, mediaType, modelId: selectedModelId, promptPair, executionBudgetUsd }, env = {}) {
  if (provider === 'openrouter') throw new WorkflowProviderError('media_provider_not_implemented', 'OpenRouter media generation is not implemented in this runtime.', 503, { provider, mediaType });
  if (!['fal', 'replicate'].includes(provider) || !['image', 'video'].includes(mediaType)) throw new WorkflowProviderError('invalid_media_request', 'Provider or media type is invalid.', 400);
  if (env.WORKFLOW_MEDIA_EXECUTION_ENABLED !== 'true') throw new WorkflowProviderError('media_execution_disabled', 'Media execution is disabled.', 503);
  const maxBudget = finitePositive(env.WORKFLOW_MEDIA_MAX_BUDGET_USD);
  if (!maxBudget || !Number.isFinite(executionBudgetUsd) || executionBudgetUsd <= 0 || executionBudgetUsd > maxBudget) {
    throw new WorkflowProviderError('media_budget_blocked', 'Execution budget is missing or exceeds the configured maximum.', 503, { maxBudgetUsd: maxBudget });
  }
  const modelId = requiredEnv(env, mediaModelEnv(provider, mediaType));
  if (selectedModelId !== undefined && selectedModelId !== null && selectedModelId !== modelId) {
    throw new WorkflowProviderError('media_model_selection_mismatch', 'Selected media model does not match the server-approved provider mapping.', 409, { provider, mediaType, configuredModelId: modelId });
  }
  const capability = MEDIA_CAPABILITIES.get(`${provider}:${modelId}`);
  if (!capability || capability.mediaType !== mediaType) throw new WorkflowProviderError('media_model_mapping_invalid', 'Configured media model is not in the verified capability map.', 503, { provider, mediaType, modelId });
  const compiled = compilePromptPair(promptPair, capability, env);
  const output = promptPair.megaPrompt.output || {};
  if (capability.aspectRatios && !capability.aspectRatios.includes(output.aspectRatio)) {
    throw new WorkflowProviderError('media_capability_mismatch', 'Canonical aspect ratio is unsupported by the configured model.', 422, { aspectRatio: output.aspectRatio, supported: capability.aspectRatios });
  }
  const input = { prompt: compiled.prompt };
  if (capability.inputProfile === 'fal-image') Object.assign(input, { image_size: { width: output.widthPx, height: output.heightPx }, output_format: 'png', quality: 'high', num_images: 1 });
  if (capability.inputProfile === 'replicate-image') Object.assign(input, { aspect_ratio: output.aspectRatio, output_format: 'png' });
  if (capability.inputProfile === 'fal-video' || capability.inputProfile === 'replicate-video') Object.assign(input, { aspect_ratio: output.aspectRatio, duration: compiled.duration });
  return { provider, mediaType, modelId, executionBudgetUsd, input, warnings: compiled.warnings };
}

export async function submitMediaJob(prepared, env, options = {}) {
  let url;
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  let body;
  if (prepared.provider === 'fal') {
    const key = requiredEnv(env, 'FAL_KEY', 16);
    url = `https://queue.fal.run/${prepared.modelId}`;
    headers.Authorization = `Key ${key}`;
    body = prepared.input;
  } else {
    const token = requiredEnv(env, 'REPLICATE_API_TOKEN', 16);
    url = `https://api.replicate.com/v1/models/${prepared.modelId}/predictions`;
    headers.Authorization = `Token ${token}`;
    headers.Prefer = 'respond-async';
    body = { input: prepared.input };
  }
  const { response, bytes } = await fetchAndReadWithTimeout(url, { method: 'POST', headers, body: JSON.stringify(body) }, 30_000, 262_144, fetchImpl(options));
  if (!response.ok) throw new WorkflowProviderError('media_provider_failed', `${prepared.provider} returned HTTP ${response.status}.`, response.status === 429 ? 503 : 502);
  const payload = decodeJson(bytes, 'media_provider_invalid');
  const providerJobId = payload.request_id || payload.id;
  if (typeof providerJobId !== 'string' || !providerJobId) throw new WorkflowProviderError('media_provider_invalid', 'Media provider omitted job ID.', 502);
  return { providerJobId, raw: payload };
}

export const workflowProviderInternals = {
  MEDIA_CAPABILITIES,
  PILOT_BILLING_MODES,
  PROMPT_AUTHOR_MODELS,
  STAGE_MODEL_POLICY,
  compilePromptPair,
  callOpenRouterJson,
  estimatePilotCall,
  normalizeMarket,
  pilotBillingMode
};
