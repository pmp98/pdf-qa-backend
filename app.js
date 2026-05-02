require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const authRoutes = require("./routes/auth");
const uploadRoutes = require("./routes/upload");
const askRoutes = require("./routes/ask");
const documentRoutes = require("./routes/documents");
const summarizeRoutes = require("./routes/summarize");
const chatRoutes = require("./routes/chat");
const { notFoundMiddleware } = require("./middlewares/notFoundMiddleware");
const { errorMiddleware } = require("./middlewares/errorMiddleware");

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "*",
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.use("/auth", authRoutes);
app.use(uploadRoutes);
app.use(askRoutes);
app.use(documentRoutes);
app.use(summarizeRoutes);
app.use(chatRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

module.exports = app;
