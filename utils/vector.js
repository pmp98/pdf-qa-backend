/**
 * Format a float array for PostgreSQL pgvector literal casting ($1::vector).
 */
function toVectorLiteral(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error("Embedding must be a non-empty numeric array");
  }
  return `[${values.map((v) => Number(v)).join(",")}]`;
}

module.exports = { toVectorLiteral };
