const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema({
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }],
  group: { type: mongoose.Schema.Types.ObjectId, ref: "Group", default: null },
  lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },
  archivedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  pinnedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
}, { timestamps: true });

conversationSchema.index({ participants: 1, updatedAt: -1 });
module.exports = mongoose.model("Conversation", conversationSchema);
