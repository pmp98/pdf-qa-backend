const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { User } = require("../models");
const { AppError } = require("../utils/AppError");

const SALT_ROUNDS = 12;

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

async function registerUser(email, password, name) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!validateEmail(normalizedEmail)) {
    throw new AppError("Invalid email address", 400);
  }
  if (!password || String(password).length < 8) {
    throw new AppError("Password must be at least 8 characters", 400);
  }

  const trimmedName = String(name || "").trim();
  if (!trimmedName) {
    throw new AppError("Name is required", 400);
  }
  if (trimmedName.length > 255) {
    throw new AppError("Name must be at most 255 characters", 400);
  }

  const hash = await bcrypt.hash(String(password), SALT_ROUNDS);
  try {
    const user = await User.create({
      email: normalizedEmail,
      name: trimmedName,
      password: hash,
    });
    return { id: user.id, email: user.email, name: user.name };
  } catch (err) {
    if (err.name === "SequelizeUniqueConstraintError" || err.parent?.code === "23505") {
      throw new AppError("Email already registered", 409);
    }
    throw err;
  }
}

async function loginUser(email, password) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const user = await User.findOne({
    where: { email: normalizedEmail },
    attributes: ["id", "email", "name", "password"],
  });
  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const match = await bcrypt.compare(String(password), user.password);
  if (!match) {
    throw new AppError("Invalid email or password", 401);
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError("Server misconfiguration: JWT_SECRET missing", 500);
  }

  const token = jwt.sign(
    { sub: user.id, email: user.email },
    secret,
    { expiresIn: "7d", issuer: "pdf-qa-api" }
  );

  return {
    token,
    user: { id: user.id, email: user.email, name: user.name },
  };
}

module.exports = {
  registerUser,
  loginUser,
};
