const pdfParse = require("pdf-parse");
const { AppError } = require("../utils/AppError");

/**
 * @param {Buffer} buffer
 * @returns {Promise<string>}
 */
async function extractTextFromPdf(buffer) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    throw new AppError("Invalid PDF buffer", 400);
  }

  let data;
  try {
    data = await pdfParse(buffer);
  } catch {
    throw new AppError("Failed to parse PDF. The file may be corrupted or encrypted.", 400);
  }

  const text = (data.text || "").trim();
  if (!text) {
    throw new AppError("No extractable text found in this PDF", 422);
  }

  return text;
}

module.exports = { extractTextFromPdf };
