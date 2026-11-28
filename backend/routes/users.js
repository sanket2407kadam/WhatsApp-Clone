const express = require("express");
const User = require("../models/User");
const requireAuth = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(requireAuth);

router.get("/", asyncHandler(async (req, res) => {
  const users = await User.find({ _id: { $ne: req.user._id } }).select("name email phone about avatar isOnline lastSeen").sort({ name: 1 });
  res.json(users);
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select("name email phone about avatar isOnline lastSeen");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
}));

router.put("/profile", asyncHandler(async (req, res) => {
  const { name, phone, about, avatar } = req.body;
  if (name !== undefined && !name.trim()) return res.status(400).json({ message: "Name cannot be empty" });
  if (avatar !== undefined && typeof avatar !== "string") return res.status(400).json({ message: "Avatar URL must be a string" });
  const user = await User.findByIdAndUpdate(req.user._id, {
    ...(name !== undefined && { name: name.trim() }),
    ...(phone !== undefined && { phone: String(phone).trim() }),
    ...(about !== undefined && { about: String(about).trim().slice(0, 140) }),
    ...(avatar !== undefined && { avatar }),
  }, { new: true, runValidators: true });
  res.json(user);
}));

router.put("/status", asyncHandler(async (req, res) => {
  const { about, isOnline } = req.body;
  const user = await User.findByIdAndUpdate(req.user._id, {
    ...(about !== undefined && { about: String(about).slice(0, 140) }),
    ...(typeof isOnline === "boolean" && { isOnline, ...(!isOnline && { lastSeen: new Date() }) }),
  }, { new: true }).select("name email phone about avatar isOnline lastSeen");
  res.json(user);
}));

module.exports = router;
