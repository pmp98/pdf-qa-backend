const multer = require("multer");
const { AppError } = require("../utils/AppError");

function errorMiddleware(err, req, res, _next) {
  if (err instanceof multer.MulterError) {
    const statusCode = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(statusCode).json({
      success: false,
      error:
        err.code === "LIMIT_FILE_SIZE"
          ? "File too large"
          : `Upload error: ${err.message}`,
    });
  }

  if (err && err.message === "Only PDF files are allowed") {
    return res.status(400).json({ success: false, error: err.message });
  }

  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const message =
    err instanceof AppError
      ? err.message
      : process.env.NODE_ENV === "production"
        ? "Internal server error"
        : err.message || "Internal server error";

  if (!(err instanceof AppError)) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    error: message,
  });
}

module.exports = { errorMiddleware };
