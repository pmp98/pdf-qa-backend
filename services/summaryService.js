const { generateText } = require("./openaiService");
const { AppError } = require("../utils/AppError");
const { getDocumentForUser, getChunksForDocument } = require("./documentService");
const { mapLimit } = require("../utils/mapLimit");

const CHUNKS_PER_BATCH = 6;
const MAX_COMBINED_FOR_FINAL = 24000;

/**
 * Summarize a contiguous batch of chunk texts into one short summary.
 */
async function summarizeChunkBatch(batchText, batchIndex, totalBatches) {
  const prompt = `You are summarizing part ${batchIndex + 1} of ${totalBatches} of a longer document.
Produce a factual summary (bullet points or short paragraphs) capturing key ideas only. Do not invent facts.

Text:
${batchText}`;

  return generateText([{ role: "user", content: prompt }], {
    temperature: 0.25,
    maxOutputTokens: 2048,
  });
}

/**
 * Hierarchical summarization: per-batch chunk summaries, then merge into a final document summary.
 * @param {number} userId
 * @param {number} documentId
 */
async function summarizeDocumentForUser(userId, documentId) {
  await getDocumentForUser(userId, documentId);
  const chunks = await getChunksForDocument(documentId);
  if (chunks.length === 0) {
    throw new AppError("No chunks available for this document", 422);
  }

  const batches = [];
  for (let i = 0; i < chunks.length; i += CHUNKS_PER_BATCH) {
    const slice = chunks.slice(i, i + CHUNKS_PER_BATCH);
    const combined = slice.map((c) => c.content).join("\n\n");
    batches.push(combined);
  }

  const levelOne = await mapLimit(
    batches.map((text, idx) => ({ text, idx })),
    3,
    async ({ text, idx }) => {
      const summary = await summarizeChunkBatch(text, idx, batches.length);
      return summary;
    }
  );

  let condensed = levelOne.map((s, i) => `Section ${i + 1} summary:\n${s}`).join("\n\n");

  while (condensed.length > MAX_COMBINED_FOR_FINAL) {
    const parts = splitRoughly(condensed, MAX_COMBINED_FOR_FINAL / 2);
    const midSummaries = await mapLimit(parts, 2, async (part, pIdx) => {
      const prompt = `Condense the following intermediate summaries (part ${
        pIdx + 1
      }) into a shorter summary. Preserve structure and unique facts.

${part}`;
      return generateText([{ role: "user", content: prompt }], {
        temperature: 0.2,
        maxOutputTokens: 4096,
      });
    });
    condensed = midSummaries.join("\n\n");
  }

  const finalPrompt = `You are writing the final summary of a document for a busy reader.
Use the section summaries below. Produce:
1) A short executive overview (3-6 sentences)
2) Key themes / findings as bullets
3) Notable details only if they add clarity

Do not invent information not supported by the summaries.

Section summaries:
${condensed}`;

  const finalSummary = await generateText([{ role: "user", content: finalPrompt }], {
    temperature: 0.25,
    maxOutputTokens: 8192,
  });

  return {
    documentId,
    chunkCount: chunks.length,
    levelOneSummaries: levelOne,
    summary: finalSummary,
  };
}

function splitRoughly(text, maxPartLen) {
  if (!text || text.length <= maxPartLen) return [text];
  const parts = [];
  let i = 0;
  while (i < text.length) {
    let j = Math.min(i + maxPartLen, text.length);
    if (j < text.length) {
      const rel = text.lastIndexOf("\n\n", j);
      if (rel > i) j = rel;
    }
    if (j <= i) {
      j = Math.min(i + maxPartLen, text.length);
    }
    const piece = text.slice(i, j).trim();
    if (piece) parts.push(piece);
    i = j;
  }
  return parts.length ? parts : [text];
}

module.exports = { summarizeDocumentForUser };
