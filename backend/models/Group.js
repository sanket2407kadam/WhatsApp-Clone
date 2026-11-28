const mongoose = require("mongoose");

const groupSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, maxlength: 500, default: "" },
  avatar: { type: String, default: "" },
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  admins: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation" },
}, { timestamps: true });

module.exports = mongoose.model("Group", groupSchema);
