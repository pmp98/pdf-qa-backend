const { AppError } = require("../utils/AppError");
const { sendChatMessage, listMessagesForChat } = require("../services/chatService");

async function postChat(req, res) {
  const result = await sendChatMessage(req.user.id, req.body || {});
  res.json({ success: true, data: result });
}

async function getChatMessages(req, res) {
  const chatId = Number(req.params.chatId);
  if (!Number.isFinite(chatId)) {
    throw new AppError("Invalid chat id", 400);
  }
  const messages = await listMessagesForChat(req.user.id, chatId);
  res.json({ success: true, data: { messages } });
}

module.exports = { postChat, getChatMessages };
