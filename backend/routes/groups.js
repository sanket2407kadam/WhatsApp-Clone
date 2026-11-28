const express = require("express");
const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Group = require("../models/Group");
const requireAuth = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(requireAuth);

router.get("/", asyncHandler(async (req, res) => {
  const groups = await Group.find({ members: req.user._id }).populate("members", "name email avatar isOnline");
  res.json(groups);
}));

router.post("/", asyncHandler(async (req, res) => {
  const { name, members = [], description = "" } = req.body;
  if (!name?.trim()) return res.status(400).json({ message: "Group name is required" });
  if (!Array.isArray(members)) return res.status(400).json({ message: "Members must be a list of user IDs" });
  const memberIds = [...new Set([req.user._id.toString(), ...members.map(String)])];
  if (memberIds.some((id) => !mongoose.isValidObjectId(id))) return res.status(400).json({ message: "Invalid group member" });
  const group = await Group.create({ name: name.trim(), description, members: memberIds, admins: [req.user._id] });
  const conversation = await Conversation.create({ participants: memberIds, group: group._id });
  group.conversation = conversation._id;
  await group.save();
  const populated = await Conversation.findById(conversation._id)
    .populate("participants", "name email phone about avatar isOnline lastSeen")
    .populate("group", "name avatar");
  req.app.get("io").to(memberIds.map((id) => `user:${id}`)).emit("group:created", populated);
  res.status(201).json(populated);
}));

router.put("/:id", asyncHandler(async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group || !group.members.some((id) => id.equals(req.user._id))) return res.status(404).json({ message: "Group not found" });
  if (!group.admins.some((id) => id.equals(req.user._id))) return res.status(403).json({ message: "Only group admins can manage members" });
  const { name, description, addMembers = [], removeMembers = [], avatar } = req.body;
  if (name !== undefined) group.name = String(name).trim();
  if (description !== undefined) group.description = String(description).slice(0, 500);
  if (avatar !== undefined) group.avatar = String(avatar);
  for (const id of addMembers) {
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: "Invalid member ID" });
    group.members.addToSet(id);
  }
  for (const id of removeMembers) {
    if (group.admins.some((admin) => admin.equals(id))) return res.status(400).json({ message: "Remove admin privileges before removing an admin" });
    group.members.pull(id);
  }
  await group.save();
  await Conversation.updateOne({ _id: group.conversation }, { $set: { participants: group.members } });
  const conversation = await Conversation.findById(group.conversation)
    .populate("participants", "name email phone about avatar isOnline lastSeen").populate("group", "name avatar");
  req.app.get("io").to(`conversation:${conversation._id}`).emit("group:updated", conversation);
  res.json(conversation);
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group || !group.members.some((id) => id.equals(req.user._id))) return res.status(404).json({ message: "Group not found" });
  if (!group.admins.some((id) => id.equals(req.user._id))) return res.status(403).json({ message: "Only a group admin can delete this group" });
  await Conversation.deleteOne({ _id: group.conversation });
  await group.deleteOne();
  req.app.get("io").emit("group:deleted", { groupId: group._id });
  res.json({ deleted: true });
}));

module.exports = router;
