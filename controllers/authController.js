const { registerUser, loginUser } = require("../services/authService");

async function register(req, res) {
  const { email, password, name } = req.body || {};
  const user = await registerUser(email, password, name);
  res.status(201).json({
    success: true,
    data: { id: user.id, email: user.email, name: user.name },
  });
}

async function login(req, res) {
  const { email, password } = req.body || {};
  const result = await loginUser(email, password);
  res.json({
    success: true,
    data: {
      token: result.token,
      user: result.user,
    },
  });
}

module.exports = { register, login };
