const express = require("express");
const { asyncHandler } = require("../utils/asyncHandler");
const { authMiddleware } = require("../middlewares/authMiddleware");
const { ask } = require("../controllers/askController");

const router = express.Router();

router.post("/ask", authMiddleware, asyncHandler(ask));

module.exports = router;
