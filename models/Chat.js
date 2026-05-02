const { DataTypes } = require("sequelize");

/**
 * A conversation thread (optional link to one document for scoped RAG).
 * @param {import("sequelize").Sequelize} sequelize
 */
function defineChat(sequelize) {
  return sequelize.define(
    "Chat",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "user_id",
        references: { model: "users", key: "id" },
      },
      documentId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "document_id",
        references: { model: "documents", key: "id" },
      },
    },
    {
      tableName: "chats",
      timestamps: true,
      updatedAt: false,
    }
  );
}

module.exports = { defineChat };
