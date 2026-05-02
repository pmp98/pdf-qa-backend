const { Chat, Message } = require("../models");
const { AppError } = require("../utils/AppError");
const { fetchTopChunks } = require("./ragService");
const { generateText } = require("./openaiService");
const { getDocumentForUser } = require("./documentService");

const HISTORY_LIMIT = 10;

/**
 * Load or validate a chat row for this user.
 * @param {number} userId
 * @param {number | undefined} chatId
 * @param {number | undefined | null} documentId — only used when starting a new chat
 */
async function resolveChat(userId, chatId, documentId) {
  if (chatId != null && Number.isFinite(Number(chatId))) {
    const chat = await Chat.findOne({
      where: { id: Number(chatId), userId },
    });
    if (!chat) {
      throw new AppError("Chat not found", 404);
    }
    const requestedDocId =
      documentId != null && Number.isFinite(Number(documentId))
        ? Number(documentId)
        : null;
    if (
      requestedDocId != null &&
      chat.documentId != null &&
      chat.documentId !== requestedDocId
    ) {
      throw new AppError("document_id does not match this chat", 400);
    }
    return chat;
  }

  let docId = null;
  if (documentId != null && Number.isFinite(Number(documentId))) {
    await getDocumentForUser(userId, Number(documentId));
    docId = Number(documentId);
  }

  return Chat.create({ userId, documentId: docId });
}

/**
 * Last N messages in chronological order (oldest first).
 * @param {number} chatId
 * @param {number} limit
 */
async function getRecentMessages(chatId, limit) {
  const rows = await Message.findAll({
    where: { chatId },
    order: [["createdAt", "DESC"]],
    limit,
    raw: true,
  });
  return rows.reverse();
}

/**
 * Persisted chat with RAG context on each turn + short history for follow-ups.
 * @param {number} userId
 * @param {{ message: string, chat_id?: number, document_id?: number }} body
 */
async function sendChatMessage(userId, body) {
  const text = String(body?.message || "").trim();
  if (!text) {
    throw new AppError("message is required", 400);
  }

  const chat = await resolveChat(userId, body?.chat_id, body?.document_id);

  await Message.create({
    chatId: chat.id,
    role: "user",
    content: text,
  });

  const history = await getRecentMessages(chat.id, HISTORY_LIMIT);

  const rows = await fetchTopChunks(userId, text, {
    documentId: chat.documentId,
  });

  if (!rows.length) {
    throw new AppError(
      "No indexed content found. Upload a PDF first.",
      404
    );
  }

  const context = rows
    .map((row, idx) => `[${idx + 1}] (document_id=${row.document_id})\n${row.content}`)
    .join("\n\n---\n\n");

  const systemContent = `You are a helpful assistant. Answer using ONLY the context excerpts below. If the answer is not contained in the context, say you don't know based on the provided documents. Answer concisely and cite excerpt numbers when possible.

Context:
${context}`;

  const messages = [
    { role: "system", content: systemContent },
    ...history.map((m) => ({ role: m.role, content: m.content })),
  ];

  const answer = await generateText(messages, { temperature: 0.2 });

  await Message.create({
    chatId: chat.id,
    role: "assistant",
    content: answer,
  });

  return {
    chat_id: chat.id,
    answer,
    sources: rows.map((r) => ({
      chunkId: r.id,
      documentId: r.document_id,
      distance: Number(r.distance),
    })),
  };
}

/**
 * Full message list for a chat (newest conversations use this for UI replay).
 * @param {number} userId
 * @param {number} chatId
 */
async function listMessagesForChat(userId, chatId) {
  const chat = await Chat.findOne({
    where: { id: chatId, userId },
  });
  if (!chat) {
    throw new AppError("Chat not found", 404);
  }

  const rows = await Message.findAll({
    where: { chatId: chat.id },
    order: [["createdAt", "ASC"]],
    raw: true,
  });

  return rows.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    created_at: m.createdAt,
  }));
}

/**
 * Latest chat thread for a document (for dashboard reload / login restore).
 * @param {number} userId
 * @param {number} documentId
 */
async function getLatestChatWithMessagesForDocument(userId, documentId) {
  await getDocumentForUser(userId, documentId);

  const chat = await Chat.findOne({
    where: { userId, documentId },
    order: [["createdAt", "DESC"]],
    attributes: ["id"],
  });

  if (!chat) {
    return { chat_id: null, messages: [] };
  }

  const rows = await Message.findAll({
    where: { chatId: chat.id },
    order: [["createdAt", "ASC"]],
    raw: true,
  });

  return {
    chat_id: chat.id,
    messages: rows.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      created_at: m.createdAt,
    })),
  };
}

module.exports = {
  sendChatMessage,
  listMessagesForChat,
  getLatestChatWithMessagesForDocument,
};
