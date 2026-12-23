const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { validateIdParam } = require("../utils/validateId");

const {
    addReview,
    getRecipeReviews,
    updateReview,
    deleteReview
} = require("../controllers/reviewController");

router.param("recipe_id", validateIdParam);
router.param("id", validateIdParam);

router.post("/recipes/:recipe_id/reviews", authMiddleware, addReview);

router.get("/recipes/:recipe_id/reviews", getRecipeReviews);

router.put("/reviews/:id", authMiddleware, updateReview);

router.delete("/reviews/:id", authMiddleware, deleteReview);

module.exports = router;