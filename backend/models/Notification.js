const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation" },
  message: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },
  type: { type: String, enum: ["message", "group"], required: true },
  read: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model("Notification", notificationSchema);
