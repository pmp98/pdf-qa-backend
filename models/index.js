const sequelize = require("../db/sequelize");
const { defineUser } = require("./User");
const { defineDocument } = require("./Document");
const { defineChunk } = require("./Chunk");
const { defineChat } = require("./Chat");
const { defineMessage } = require("./Message");

const User = defineUser(sequelize);
const Document = defineDocument(sequelize);
const Chunk = defineChunk(sequelize);
const Chat = defineChat(sequelize);
const Message = defineMessage(sequelize);

User.hasMany(Document, { foreignKey: "userId", as: "documents" });
Document.belongsTo(User, { foreignKey: "userId", as: "user" });

Document.hasMany(Chunk, { foreignKey: "documentId", as: "chunks" });
Chunk.belongsTo(Document, { foreignKey: "documentId", as: "document" });

User.hasMany(Chat, { foreignKey: "userId", as: "chats" });
Chat.belongsTo(User, { foreignKey: "userId", as: "user" });

Document.hasMany(Chat, { foreignKey: "documentId", as: "chats" });
Chat.belongsTo(Document, { foreignKey: "documentId", as: "document" });

Chat.hasMany(Message, { foreignKey: "chatId", as: "messages" });
Message.belongsTo(Chat, { foreignKey: "chatId", as: "chat" });

module.exports = {
  sequelize,
  User,
  Document,
  Chunk,
  Chat,
  Message,
};
