const express = require("express");
const { asyncHandler } = require("../utils/asyncHandler");
const { authMiddleware } = require("../middlewares/authMiddleware");
const { summarize } = require("../controllers/summaryController");

const router = express.Router();

router.post("/summarize", authMiddleware, asyncHandler(summarize));

module.exports = router;
