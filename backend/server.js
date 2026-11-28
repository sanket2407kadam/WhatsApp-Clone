require("dotenv").config();
const http = require("http");
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const connectDatabase = require("./config/db");
const User = require("./models/User");
const Conversation = require("./models/Conversation");

if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required");

const app = express();
const server = http.createServer(app);
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000").split(",").map((origin) => origin.trim());
const io = new Server(server, { cors: { origin: allowedOrigins, methods: ["GET", "POST", "PUT", "DELETE"] } });
app.set("io", io);
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/users", require("./routes/users"));
app.use("/api/conversations", require("./routes/conversations"));
app.use("/api/messages", require("./routes/messages"));
app.use("/api/groups", require("./routes/groups"));
app.use("/api/uploads", require("./routes/uploads"));
app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.name === "ValidationError") return res.status(400).json({ message: error.message });
  if (error.name === "CastError") return res.status(400).json({ message: "Invalid identifier" });
  if (error.code === 11000) return res.status(409).json({ message: "An account with that email already exists" });
  if (error instanceof require("multer").MulterError) return res.status(400).json({ message: error.message });
  if (error.message === "Unsupported file type") return res.status(400).json({ message: error.message });
  res.status(500).json({ message: "An unexpected server error occurred" });
});

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error("Authentication required"));
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    socket.data.userId = payload.userId;
    next();
  } catch (_error) { next(new Error("Invalid or expired token")); }
});

io.on("connection", async (socket) => {
  const userId = socket.data.userId;
  socket.join(`user:${userId}`);
  await User.findByIdAndUpdate(userId, { isOnline: true });
  io.emit("presence", { userId, isOnline: true });

  socket.on("conversation:join", async (conversationId) => {
    const isMember = await Conversation.exists({ _id: conversationId, participants: userId });
    if (!isMember) return;
    for (const room of socket.rooms) {
      if (room.startsWith("conversation:")) socket.leave(room);
    }
    socket.join(`conversation:${conversationId}`);
  });
  socket.on("typing", async ({ conversationId, isTyping }) => {
    const isMember = await Conversation.exists({ _id: conversationId, participants: userId });
    if (isMember) socket.to(`conversation:${conversationId}`).emit("typing", { conversationId, isTyping: Boolean(isTyping), userId });
  });
  socket.on("disconnect", async () => {
    const remaining = await io.in(`user:${userId}`).fetchSockets();
    if (remaining.length) return;
    await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
    io.emit("presence", { userId, isOnline: false, lastSeen: new Date() });
  });
});

const port = Number(process.env.PORT) || 5000;
connectDatabase().then(() => server.listen(port, () => console.log(`API and Socket.IO listening on http://localhost:${port}`)))
  .catch((error) => { console.error("Could not start server:", error.message); process.exitCode = 1; });
