const jwt = require("jsonwebtoken");
const User = require("../models/User");

function createToken(userId) {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required");
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function publicUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    about: user.about,
    avatar: user.avatar,
    isOnline: user.isOnline,
    lastSeen: user.lastSeen,
  };
}

async function register(req, res) {
  const { name, email, phone, password } = req.body;
  if (!name?.trim() || !email?.trim() || !password || !phone?.trim()) {
    return res.status(400).json({ message: "Name, email, phone, and password are required" });
  }
  if (password.length < 8) return res.status(400).json({ message: "Password must be at least 8 characters" });
  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ message: "An account with this email already exists" });
  const user = await User.create({ name: name.trim(), email: normalizedEmail, phone: phone.trim(), password });
  res.status(201).json({ token: createToken(user._id.toString()), user: publicUser(user) });
}

async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: "Email and password are required" });
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
  if (!user || !(await user.comparePassword(password))) return res.status(401).json({ message: "Email or password is incorrect" });
  res.json({ token: createToken(user._id.toString()), user: publicUser(user) });
}

async function me(req, res) {
  res.json(publicUser(req.user));
}

module.exports = { register, login, me };
