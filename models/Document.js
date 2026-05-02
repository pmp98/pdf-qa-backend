const { DataTypes } = require("sequelize");

/**
 * @param {import("sequelize").Sequelize} sequelize
 */
function defineDocument(sequelize) {
  const Document = sequelize.define(
    "Document",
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
      filename: {
        type: DataTypes.STRING(512),
        allowNull: false,
      },
      storagePath: {
        type: DataTypes.STRING(1024),
        allowNull: true,
        field: "storage_path",
      },
    },
    {
      tableName: "documents",
    }
  );

  return Document;
}

module.exports = { defineDocument };
