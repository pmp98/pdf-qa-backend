const express = require("express");
const { asyncHandler } = require("../utils/asyncHandler");
const { authMiddleware } = require("../middlewares/authMiddleware");
const { uploadPdf } = require("../middlewares/uploadMiddleware");
const { handlePdfUpload } = require("../controllers/uploadController");

const router = express.Router();

router.post(
  "/upload",
  authMiddleware,
  uploadPdf.single("file"),
  asyncHandler(handlePdfUpload)
);

module.exports = router;
