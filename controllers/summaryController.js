const { summarizeDocumentForUser } = require("../services/summaryService");
const { AppError } = require("../utils/AppError");

async function summarize(req, res) {
  const documentId = Number((req.body || {}).documentId);
  if (!Number.isFinite(documentId)) {
    throw new AppError("documentId is required and must be a number", 400);
  }

  const result = await summarizeDocumentForUser(req.user.id, documentId);
  res.json({
    success: true,
    data: result,
  });
}

module.exports = { summarize };
