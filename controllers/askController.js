const { answerQuestion } = require("../services/ragService");

async function ask(req, res) {
  const { question, documentId } = req.body || {};
  const result = await answerQuestion(req.user.id, question, {
    documentId: documentId ?? null,
  });
  res.json({
    success: true,
    data: result,
  });
}

module.exports = { ask };
