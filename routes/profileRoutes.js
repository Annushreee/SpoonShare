const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
    getMyProfile,
    updateMyProfile,
    getUserProfile
} = require("../controllers/profileController");

// Private routes
router.get("/me", authMiddleware, getMyProfile);
router.put("/me", authMiddleware, updateMyProfile);

// Public route
router.get("/:username", getUserProfile);

module.exports = router;