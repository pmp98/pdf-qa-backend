const express = require("express");
const { asyncHandler } = require("../utils/asyncHandler");
const { authMiddleware } = require("../middlewares/authMiddleware");
const {
  listDocuments,
  getDocumentChat,
  downloadDocumentPdf,
} = require("../controllers/documentController");

const router = express.Router();

router.get(
  "/documents/:documentId/chat",
  authMiddleware,
  asyncHandler(getDocumentChat)
);
router.get(
  "/documents/:documentId/file",
  authMiddleware,
  asyncHandler(downloadDocumentPdf)
);
router.get("/documents", authMiddleware, asyncHandler(listDocuments));

module.exports = router;
