const express = require("express");
const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Notification = require("../models/Notification");
const User = require("../models/User");
const requireAuth = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(requireAuth);

router.get("/:conversationId", asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.conversationId, participants: req.user._id });
  if (!conversation) return res.status(404).json({ message: "Conversation not found" });
  await Message.updateMany({
    conversation: conversation._id, sender: { $ne: req.user._id }, status: { $ne: "read" },
  }, { $set: { status: "read" }, $addToSet: { readBy: req.user._id } });
  const messages = await Message.find({ conversation: conversation._id })
    .populate("sender", "name avatar").sort({ createdAt: 1 }).limit(500);
  const io = req.app.get("io");
  messages.forEach((message) => {
    if (!message.sender._id.equals(req.user._id)) {
      io.to(`user:${message.sender._id}`).emit("message:status", { messageId: message._id, status: "read" });
    }
  });
  res.json(messages);
}));

router.post("/", asyncHandler(async (req, res) => {
  const { conversationId, text = "", attachment } = req.body;
  if (!mongoose.isValidObjectId(conversationId)) return res.status(400).json({ message: "Invalid conversation" });
  if (!text.trim() && !attachment) return res.status(400).json({ message: "A message or attachment is required" });
  const conversation = await Conversation.findOne({ _id: conversationId, participants: req.user._id });
  if (!conversation) return res.status(404).json({ message: "Conversation not found" });
  if (attachment && (!attachment.url || !attachment.name || !attachment.type)) {
    return res.status(400).json({ message: "Attachment details are incomplete" });
  }
  const recipientIds = conversation.participants.filter((id) => !id.equals(req.user._id));
  const onlineRecipients = await User.countDocuments({ _id: { $in: recipientIds }, isOnline: true });
  const activeSockets = await req.app.get("io").in(`conversation:${conversation._id}`).fetchSockets();
  const readingIds = [...new Set(activeSockets.map((socket) => socket.data.userId)
    .filter((id) => recipientIds.some((recipientId) => recipientId.toString() === id)))];
  const message = await Message.create({
    conversation: conversation._id, sender: req.user._id, text: text.trim(),
    ...(attachment && { attachment }), readBy: [req.user._id, ...readingIds],
    status: readingIds.length ? "read" : onlineRecipients ? "delivered" : "sent",
  });
  conversation.lastMessage = message._id;
  conversation.archivedBy = conversation.archivedBy.filter((id) => id.equals(req.user._id));
  await conversation.save();
  const populated = await message.populate("sender", "name avatar");
  const io = req.app.get("io");
  io.to(`conversation:${conversation._id}`).emit("message:new", populated);
  for (const recipientId of recipientIds) {
    await Notification.create({
      recipient: recipientId, sender: req.user._id, conversation: conversation._id, message: message._id,
      type: conversation.group ? "group" : "message",
    });
    io.to(`user:${recipientId}`).emit("notification:new", { conversationId: conversation._id, message: populated });
  }
  res.status(201).json(populated);
}));

router.put("/:id", asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.id);
  if (!message) return res.status(404).json({ message: "Message not found" });
  const conversation = await Conversation.findOne({ _id: message.conversation, participants: req.user._id });
  if (!conversation || !message.sender.equals(req.user._id)) return res.status(403).json({ message: "You can only edit your own messages" });
  if (typeof req.body.text !== "string" || !req.body.text.trim()) return res.status(400).json({ message: "Message text cannot be empty" });
  if (Date.now() - message.createdAt.getTime() > 15 * 60 * 1000) return res.status(400).json({ message: "Messages can only be edited for 15 minutes" });
  message.text = req.body.text.trim();
  await message.save();
  const populated = await message.populate("sender", "name avatar");
  req.app.get("io").to(`conversation:${conversation._id}`).emit("message:updated", populated);
  res.json(populated);
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.id);
  if (!message) return res.status(404).json({ message: "Message not found" });
  const conversation = await Conversation.findOne({ _id: message.conversation, participants: req.user._id });
  if (!conversation || !message.sender.equals(req.user._id)) return res.status(403).json({ message: "You can only delete your own messages" });
  await message.deleteOne();
  if (conversation.lastMessage?.equals(message._id)) {
    const previousMessage = await Message.findOne({ conversation: conversation._id }).sort({ createdAt: -1 });
    conversation.lastMessage = previousMessage?._id || null;
    await conversation.save();
  }
  req.app.get("io").to(`conversation:${conversation._id}`).emit("message:deleted", { messageId: message._id });
  res.json({ deleted: true });
}));

module.exports = router;
