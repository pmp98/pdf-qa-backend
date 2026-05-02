const fs = require("fs/promises");
const path = require("path");
const { sequelize, Document, Chunk } = require("../models");
const { toVectorLiteral } = require("../utils/vector");
const { AppError } = require("../utils/AppError");
const { extractTextFromPdf } = require("./pdfService");
const { chunkText } = require("../utils/chunkText");
const { embedText } = require("./openaiService");
const { mapLimit } = require("../utils/mapLimit");

/** Larger chunks + modest overlap = fewer embedding tokens per PDF (override via CHUNK_* env). */
function ingestChunkParams() {
  const min = Math.max(400, Number(process.env.CHUNK_MIN_CHARS) || 2000);
  const max = Math.max(min + 200, Number(process.env.CHUNK_MAX_CHARS) || 2800);
  let overlap = Number(process.env.CHUNK_OVERLAP_CHARS);
  if (!Number.isFinite(overlap)) overlap = 100;
  overlap = Math.min(Math.max(0, overlap), Math.floor(max * 0.35));
  return { min, max, overlap };
}

async function listDocumentsForUser(userId) {
  const docs = await Document.findAll({
    where: { userId },
    attributes: [
      "id",
      "filename",
      "createdAt",
      [
        sequelize.literal(
          `(SELECT COUNT(*)::int FROM chunks AS ch WHERE ch.document_id = "Document"."id")`
        ),
        "chunk_count",
      ],
    ],
    order: [["createdAt", "DESC"]],
  });

  return docs.map((d) => {
    const p = d.get({ plain: true });
    return {
      id: p.id,
      filename: p.filename,
      created_at: p.createdAt,
      chunk_count: Number(p.chunk_count),
    };
  });
}

async function getDocumentForUser(userId, documentId) {
  const doc = await Document.findOne({
    where: { id: documentId, userId },
  });
  if (!doc) {
    throw new AppError("Document not found", 404);
  }
  const p = doc.get({ plain: true });
  return {
    id: p.id,
    user_id: p.userId,
    filename: p.filename,
    created_at: p.createdAt,
  };
}

async function getChunksForDocument(documentId) {
  return Chunk.findAll({
    where: { documentId },
    attributes: ["id", "content"],
    order: [["id", "ASC"]],
    raw: true,
  });
}

/**
 * Save raw PDF bytes next to the API process so previews survive restart/login.
 * @param {number} userId
 * @param {number} documentId
 * @param {Buffer} fileBuffer
 */
async function persistUserPdfFile(userId, documentId, fileBuffer) {
  const root = path.resolve(
    process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads")
  );
  const userSegment = String(userId);
  const userAbs = path.join(root, userSegment);
  await fs.mkdir(userAbs, { recursive: true });

  const relative = path.posix.join(userSegment, `${documentId}.pdf`);
  const absolute = path.join(userAbs, `${documentId}.pdf`);
  await fs.writeFile(absolute, fileBuffer);

  const [updated] = await Document.update(
    { storagePath: relative },
    { where: { id: documentId, userId } }
  );
  if (!updated) {
    throw new AppError("Failed to attach PDF file metadata", 500);
  }
}

/**
 * @param {number} userId
 * @param {string} filename
 * @param {Buffer} fileBuffer
 * @returns {Promise<{ documentId: number, chunkCount: number }>}
 */
async function ingestPdfForUser(userId, filename, fileBuffer) {
  const rawText = await extractTextFromPdf(fileBuffer);
  const { min, max, overlap } = ingestChunkParams();
  const chunks = chunkText(rawText, min, max, overlap);
  if (chunks.length === 0) {
    throw new AppError("No text chunks produced from PDF", 422);
  }

  const embeddingConcurrency = Math.min(
    8,
    Math.max(1, Number(process.env.EMBEDDING_CONCURRENCY) || 1)
  );
  const embeddings = await mapLimit(chunks, embeddingConcurrency, (content) =>
    embedText(content)
  );

  const result = await sequelize.transaction(async (t) => {
    const doc = await Document.create(
      { userId, filename: filename.slice(0, 512) },
      { transaction: t }
    );

    for (let i = 0; i < chunks.length; i++) {
      const literal = toVectorLiteral(embeddings[i]);
      await sequelize.query(
        `INSERT INTO chunks (document_id, content, embedding) VALUES ($1, $2, $3::vector)`,
        { bind: [doc.id, chunks[i], literal], transaction: t }
      );
    }

    return { documentId: doc.id, chunkCount: chunks.length };
  });

  try {
    await persistUserPdfFile(userId, result.documentId, fileBuffer);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError("Failed to save PDF file", 500);
  }

  return result;
}

module.exports = {
  listDocumentsForUser,
  getDocumentForUser,
  getChunksForDocument,
  ingestPdfForUser,
};
