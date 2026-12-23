const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
    getMyProfile,
    updateMyProfile,
    getUserProfile,
    getUserFavorites
} = require("../controllers/profileController");

// Private routes
router.get("/me", authMiddleware, getMyProfile);
router.put("/me", authMiddleware, updateMyProfile);

// Private: only the user and their followers can see favorites
router.get("/:username/favorites", authMiddleware, getUserFavorites);

// Public route
router.get("/:username", getUserProfile);

module.exports = router;