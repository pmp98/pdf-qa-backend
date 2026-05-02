const { DataTypes } = require("sequelize");

/**
 * Text segments of a document. The `embedding` column is pgvector `vector(768)`
 * (OpenAI text-embedding-3-small with dimensions=768);
 * it is not mapped here so Sequelize never reads/writes it—use raw SQL for inserts and similarity search.
 *
 * @param {import("sequelize").Sequelize} sequelize
 */
function defineChunk(sequelize) {
  const Chunk = sequelize.define(
    "Chunk",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      documentId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "document_id",
        references: { model: "documents", key: "id" },
      },
      content: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
    },
    {
      tableName: "chunks",
      timestamps: false,
    }
  );

  return Chunk;
}

module.exports = { defineChunk };
