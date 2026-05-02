/** Cost-aware defaults: fewer, larger chunks = fewer embed calls + less overlap waste (OpenAI bills by tokens). */
const DEFAULT_MIN = 2000;
const DEFAULT_MAX = 2800;
const DEFAULT_OVERLAP = 100;

/**
 * Split plain text into chunks between min and max characters with overlap.
 * Prefers breaking near sentence boundaries within the window.
 * Smaller maxSize → more chunks → higher ingest cost; larger maxSize → fewer embeddings per document.
 */
function chunkText(
  text,
  minSize = DEFAULT_MIN,
  maxSize = DEFAULT_MAX,
  overlap = DEFAULT_OVERLAP
) {
  const normalized = (text || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const chunks = [];
  let start = 0;

  while (start < normalized.length) {
    const hardEnd = Math.min(start + maxSize, normalized.length);
    let end = hardEnd;

    if (hardEnd < normalized.length) {
      const windowStart = Math.max(start + minSize, start);
      const slice = normalized.slice(windowStart, hardEnd);
      const breakIdx = findSoftBreak(slice);
      if (breakIdx >= 0) {
        end = windowStart + breakIdx + 1;
      }
    }

    const piece = normalized.slice(start, end).trim();
    if (piece.length > 0) chunks.push(piece);

    if (end >= normalized.length) break;
    const nextStart = end - overlap;
    start = nextStart > start ? nextStart : end;
  }

  return chunks;
}

function findSoftBreak(slice) {
  const delimiters = ["\n\n", "\n", ". ", "! ", "? ", "; ", ", "];
  let best = -1;
  for (const d of delimiters) {
    const idx = slice.lastIndexOf(d);
    if (idx > best) best = idx;
  }
  return best;
}

module.exports = { chunkText };
