const fs = require("fs");
const path = require("path");
const multer = require("multer");

const uploadDir = path.join(__dirname, "..", "uploads", "pgs");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const sanitizeFileName = (value) => {
  return String(value || "file")
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "") || ".jpg";
    const base = path.basename(file.originalname || "image", ext);
    const safe = sanitizeFileName(base) || "image";
    const unique = `${Date.now()}-${Math.floor(Math.random() * 1e7)}`;
    cb(null, `${unique}-${safe}${ext}`);
  }
});

const fileFilter = (_req, file, cb) => {
  if (String(file.mimetype || "").startsWith("image/")) {
    cb(null, true);
    return;
  }
  cb(new Error("Only image files are allowed."));
};

const maxUploadMb = Number(process.env.MAX_IMAGE_UPLOAD_MB || 8);

const ownerListingUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: maxUploadMb * 1024 * 1024 }
}).fields([
  { name: "coverImage", maxCount: 1 },
  { name: "bedroomPhoto", maxCount: 1 },
  { name: "bathroomPhoto", maxCount: 1 },
  { name: "kitchenPhoto", maxCount: 1 },
  { name: "diningHallPhoto", maxCount: 1 }
]);

module.exports = { ownerListingUpload };
