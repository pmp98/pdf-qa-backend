const { ingestPdfForUser } = require("../services/documentService");
const { AppError } = require("../utils/AppError");

async function handlePdfUpload(req, res) {
  if (!req.file) {
    throw new AppError("PDF file is required (field name: file)", 400);
  }

  const filename = req.file.originalname || "document.pdf";
  const { documentId, chunkCount } = await ingestPdfForUser(
    req.user.id,
    filename,
    req.file.buffer
  );

  res.status(201).json({
    success: true,
    data: {
      documentId,
      filename,
      chunkCount,
    },
  });
}

module.exports = { handlePdfUpload };
