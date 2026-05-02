const jwt = require("jsonwebtoken");
const { AppError } = require("../utils/AppError");

function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next(new AppError("Authentication required", 401));
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    return next(new AppError("Authentication required", 401));
  }

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return next(new AppError("Server misconfiguration: JWT_SECRET missing", 500));
    }
    const payload = jwt.verify(token, secret);
    const id = Number(payload.sub);
    if (!Number.isFinite(id)) {
      return next(new AppError("Invalid token payload", 401));
    }
    req.user = { id, email: payload.email };
    next();
  } catch {
    next(new AppError("Invalid or expired token", 401));
  }
}

module.exports = { authMiddleware };
