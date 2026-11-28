const express = require("express");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const requireAuth = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const supported = /^(image\/|video\/|application\/pdf|application\/msword|application\/vnd\.|text\/plain)/.test(file.mimetype);
    callback(supported ? null : new Error("Unsupported file type"), supported);
  },
});

router.post("/", requireAuth, upload.single("file"), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Choose an image, video, or document to upload" });
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return res.status(503).json({ message: "Uploads require Cloudinary credentials in backend/.env" });
  }
  cloudinary.config({ cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET });
  const url = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      resource_type: "auto", folder: "whatsapp-clone",
      public_id: `${Date.now()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`,
    }, (error, result) => error ? reject(error) : resolve(result.secure_url));
    stream.end(req.file.buffer);
  });
  res.status(201).json({ url, name: req.file.originalname, type: req.file.mimetype });
}));

module.exports = router;
