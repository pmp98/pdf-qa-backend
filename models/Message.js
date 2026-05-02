const { DataTypes } = require("sequelize");

/**
 * One user or assistant line in a chat.
 * @param {import("sequelize").Sequelize} sequelize
 */
function defineMessage(sequelize) {
  return sequelize.define(
    "Message",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      chatId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "chat_id",
        references: { model: "chats", key: "id" },
      },
      role: {
        type: DataTypes.STRING(20),
        allowNull: false,
        validate: { isIn: [["user", "assistant"]] },
      },
      content: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
    },
    {
      tableName: "messages",
      timestamps: true,
      updatedAt: false,
    }
  );
}

module.exports = { defineMessage };
