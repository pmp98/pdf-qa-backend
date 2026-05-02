const path = require("path");
const fs = require("fs");
const { AppError } = require("../utils/AppError");
const { Document } = require("../models");
const { listDocumentsForUser } = require("../services/documentService");
const {
  getLatestChatWithMessagesForDocument,
} = require("../services/chatService");

async function listDocuments(req, res) {
  const rows = await listDocumentsForUser(req.user.id);
  res.json({
    success: true,
    data: { documents: rows },
  });
}

async function getDocumentChat(req, res) {
  const documentId = Number(req.params.documentId);
  if (!Number.isFinite(documentId)) {
    throw new AppError("Invalid document id", 400);
  }
  const data = await getLatestChatWithMessagesForDocument(
    req.user.id,
    documentId
  );
  res.json({
    success: true,
    data,
  });
}

async function downloadDocumentPdf(req, res) {
  const documentId = Number(req.params.documentId);
  if (!Number.isFinite(documentId)) {
    throw new AppError("Invalid document id", 400);
  }

  const doc = await Document.findOne({
    where: { id: documentId, userId: req.user.id },
    attributes: ["filename", "storagePath"],
  });

  if (!doc || !doc.storagePath) {
    throw new AppError("PDF file not available for this document", 404);
  }

  const root = path.resolve(
    process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads")
  );
  const resolvedRoot = path.resolve(root);
  const normalizedRelative = doc.storagePath.replace(/\\/g, path.sep);
  const absolute = path.resolve(path.join(resolvedRoot, normalizedRelative));
  const rel = path.relative(resolvedRoot, absolute);

  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new AppError("Invalid storage path", 500);
  }

  if (!fs.existsSync(absolute)) {
    throw new AppError("PDF file missing on server", 404);
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `inline; filename="${encodeURIComponent(doc.filename || "document.pdf")}"`
  );
  res.sendFile(absolute);
}

module.exports = {
  listDocuments,
  getDocumentChat,
  downloadDocumentPdf,
};
