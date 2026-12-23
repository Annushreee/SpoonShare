const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { validateIdParam } = require("../utils/validateId");

const {
    addFavorite,
    getFavorites,
    removeFavorite
} = require("../controllers/favoriteController");

router.param("recipe_id", validateIdParam);

router.post("/", authMiddleware, addFavorite);
router.get("/", authMiddleware, getFavorites);
router.delete("/:recipe_id", authMiddleware, removeFavorite);

module.exports = router;