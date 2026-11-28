const express = require("express");
const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Group = require("../models/Group");
const requireAuth = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(requireAuth);

router.get("/", asyncHandler(async (req, res) => {
  const archived = req.query.archived === "true";
  const conversations = await Conversation.find({
    participants: req.user._id,
    archivedBy: archived ? req.user._id : { $ne: req.user._id },
  })
    .populate("participants", "name email phone about avatar isOnline lastSeen")
    .populate("group", "name avatar")
    .populate({ path: "lastMessage", populate: { path: "sender", select: "name" } })
    .sort({ updatedAt: -1 });
  res.json(conversations);
}));

router.post("/", asyncHandler(async (req, res) => {
  const { participantId } = req.body;
  if (!mongoose.isValidObjectId(participantId) || participantId === req.user._id.toString()) {
    return res.status(400).json({ message: "Choose a valid user to start a conversation" });
  }
  let conversation = await Conversation.findOne({
    group: null, participants: { $all: [req.user._id, participantId], $size: 2 },
  });
  if (!conversation) conversation = await Conversation.create({ participants: [req.user._id, participantId] });
  conversation = await conversation.populate([
    { path: "participants", select: "name email phone about avatar isOnline lastSeen" },
    { path: "group", select: "name avatar" },
    { path: "lastMessage" },
  ]);
  res.status(201).json(conversation);
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.id, participants: req.user._id })
    .populate("participants", "name email phone about avatar isOnline lastSeen")
    .populate("group", "name avatar")
    .populate("lastMessage");
  if (!conversation) return res.status(404).json({ message: "Conversation not found" });
  res.json(conversation);
}));

router.put("/:id/archive", asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.id, participants: req.user._id });
  if (!conversation) return res.status(404).json({ message: "Conversation not found" });
  const archived = conversation.archivedBy.some((id) => id.equals(req.user._id));
  if (archived) conversation.archivedBy.pull(req.user._id);
  else conversation.archivedBy.addToSet(req.user._id);
  await conversation.save();
  res.json({ archived: !archived });
}));

module.exports = router;
