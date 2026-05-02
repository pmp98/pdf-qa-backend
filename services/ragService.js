const { QueryTypes } = require("sequelize");
const { sequelize } = require("../models");
const { toVectorLiteral } = require("../utils/vector");
const { embedText, generateText } = require("./openaiService");
const { AppError } = require("../utils/AppError");

/** Fewer retrieved chunks = less chat input cost; 3–5 typical for RAG. */
function ragTopK() {
  const k = Number(process.env.RAG_TOP_K);
  if (Number.isFinite(k) && k >= 1 && k <= 20) return Math.floor(k);
  return 4;
}

/**
 * Vector search over the user’s indexed chunks (optionally one document).
 * @param {number} userId
 * @param {string} questionText
 * @param {{ documentId?: number | null }} [opts]
 */
async function fetchTopChunks(userId, questionText, opts = {}) {
  const q = String(questionText || "").trim();
  if (!q) {
    throw new AppError("Question is required", 400);
  }

  const questionEmbedding = await embedText(q);
  const vectorLiteral = toVectorLiteral(questionEmbedding);

  let sql = `SELECT c.id, c.content, c.document_id, c.embedding <-> $1::vector AS distance
     FROM chunks c
     INNER JOIN documents d ON d.id = c.document_id
     WHERE d.user_id = $2`;
  const bind = [vectorLiteral, userId];

  const docId = opts.documentId;
  if (docId != null && Number.isFinite(Number(docId))) {
    sql += ` AND c.document_id = $3`;
    bind.push(Number(docId));
  }

  const topK = ragTopK();
  sql += ` ORDER BY c.embedding <-> $1::vector LIMIT ${topK}`;

  const rows = await sequelize.query(sql, {
    bind,
    type: QueryTypes.SELECT,
  });

  return rows;
}

/**
 * One-off question with no stored history (POST /ask).
 * @param {number} userId
 * @param {string} question
 * @param {{ documentId?: number | null }} [opts]
 */
async function answerQuestion(userId, question, opts = {}) {
  const rows = await fetchTopChunks(userId, question, {
    documentId: opts.documentId,
  });

  if (!rows.length) {
    throw new AppError(
      "No indexed content found. Upload a PDF first.",
      404
    );
  }

  const context = rows
    .map((row, idx) => `[${idx + 1}] (document_id=${row.document_id})\n${row.content}`)
    .join("\n\n---\n\n");

  const q = String(question || "").trim();
  const userContent = `Answer using ONLY the context excerpts below. If the answer is not contained in the context, say you don't know based on the provided documents.

Context:
${context}

Question: ${q}

Answer concisely and cite which excerpt numbers you relied on when possible.`;

  const messages = [
    {
      role: "system",
      content:
        "You are a helpful assistant that answers from the user’s document excerpts.",
    },
    { role: "user", content: userContent },
  ];

  const answer = await generateText(messages, { temperature: 0.2 });
  return {
    answer,
    sources: rows.map((r) => ({
      chunkId: r.id,
      documentId: r.document_id,
      distance: Number(r.distance),
    })),
  };
}

module.exports = { answerQuestion, fetchTopChunks };
