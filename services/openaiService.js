const OpenAI = require("openai");
const { AppError } = require("../utils/AppError");

/** Matches existing pgvector column `vector(768)` */
const EMBEDDING_MODEL = "text-embedding-3-small";
const CHAT_MODEL = "gpt-4o-mini";
const EMBEDDING_DIM = 768;

let client;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRateLimitError(err) {
  const msg = String(err?.message ?? err ?? "");
  const status = err?.status ?? err?.statusCode;
  return status === 429 || /429|rate limit/i.test(msg);
}

/**
 * Retries on 429 with exponential backoff.
 * @param {() => Promise<unknown>} operation
 * @param {{ label?: string }} [meta]
 */
async function withRateLimitRetry(operation, meta = {}) {
  const label = meta.label ? `[${meta.label}] ` : "";
  const maxAttempts = Math.min(
    8,
    Math.max(1, Number(process.env.OPENAI_MAX_RETRIES) || 4)
  );
  const baseMs = Math.min(
    15000,
    Math.max(400, Number(process.env.OPENAI_RETRY_BASE_MS) || 1200)
  );
  const maxSingleWaitMs = Math.min(
    20000,
    Math.max(2000, Number(process.env.OPENAI_RETRY_MAX_WAIT_MS) || 12000)
  );
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastErr = err;
      if (isRateLimitError(err) && attempt < maxAttempts) {
        const delay = Math.min(
          maxSingleWaitMs,
          baseMs * 2 ** (attempt - 1) + Math.random() * 800
        );
        console.warn(
          `${label}OpenAI rate limit (429), attempt ${attempt}/${maxAttempts}, waiting ${Math.round(delay)}ms before retry`
        );
        await sleep(delay);
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function getClient() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    throw new AppError("Server misconfiguration: OPENAI_API_KEY missing", 500);
  }
  if (!client) {
    client = new OpenAI({ apiKey: key });
  }
  return client;
}

/**
 * Plain-text embedding for storage or similarity search.
 * `opts` is accepted for compatibility with callers that passed Gemini task types (ignored).
 * @param {string} text
 * @param {object} [_opts]
 * @returns {Promise<number[]>}
 */
async function embedText(text, _opts = {}) {
  const trimmed = (text || "").trim();
  if (!trimmed) {
    throw new AppError("Cannot embed empty text", 400);
  }

  let response;
  try {
    response = await withRateLimitRetry(
      () =>
        getClient().embeddings.create({
          model: EMBEDDING_MODEL,
          input: trimmed.slice(0, 8000),
          dimensions: EMBEDDING_DIM,
        }),
      { label: "embed" }
    );
  } catch (err) {
    const msg = err?.message || "Embedding request failed";
    if (isRateLimitError(err)) {
      throw new AppError(
        "OpenAI API rate limit or quota exceeded after retries. Wait and try again, or lower EMBEDDING_CONCURRENCY.",
        429
      );
    }
    throw new AppError(`OpenAI embeddings error: ${msg}`, 502);
  }

  const values = response.data?.[0]?.embedding;
  if (!Array.isArray(values) || values.length !== EMBEDDING_DIM) {
    throw new AppError(
      `Unexpected embedding size: expected ${EMBEDDING_DIM}, got ${values?.length ?? 0}`,
      502
    );
  }
  return values;
}

/**
 * Chat completion from a full message list (system / user / assistant).
 * @param {Array<{ role: string, content: string }>} messages
 * @param {{ maxOutputTokens?: number, temperature?: number, model?: string }} [options]
 * @returns {Promise<string>}
 */
async function generateText(messages, options = {}) {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new AppError("messages must be a non-empty array", 400);
  }

  let completion;
  try {
    completion = await withRateLimitRetry(
      () =>
        getClient().chat.completions.create({
          model: options.model || CHAT_MODEL,
          messages,
          temperature: options.temperature ?? 0.35,
          max_completion_tokens: options.maxOutputTokens ?? 8192,
        }),
      { label: "chat" }
    );
  } catch (err) {
    const msg = err?.message || "Generation request failed";
    if (isRateLimitError(err)) {
      throw new AppError(
        "OpenAI API rate limit or quota exceeded after retries.",
        429
      );
    }
    throw new AppError(`OpenAI chat error: ${msg}`, 502);
  }

  const text = completion.choices?.[0]?.message?.content;
  return (text || "").trim();
}

module.exports = {
  embedText,
  generateText,
  EMBEDDING_MODEL,
  CHAT_MODEL,
  EMBEDDING_DIM,
};
