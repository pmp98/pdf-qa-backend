const express = require("express");
const { asyncHandler } = require("../utils/asyncHandler");
const { authMiddleware } = require("../middlewares/authMiddleware");
const { postChat, getChatMessages } = require("../controllers/chatController");

const router = express.Router();

router.post("/chat", authMiddleware, asyncHandler(postChat));
router.get("/chat/:chatId/messages", authMiddleware, asyncHandler(getChatMessages));

module.exports = router;
