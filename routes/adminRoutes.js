const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const { validateIdParam } = require("../utils/validateId");

const {
    getUsers,
    updateUserStatus,
    getRecipes,
    updateRecipeStatus,
    removeRecipe
} = require("../controllers/adminController");

// Every admin route needs a login and the admin role
router.use(authMiddleware, adminMiddleware);

router.param("id", validateIdParam);

router.get("/users", getUsers);
router.put("/users/:id/status", updateUserStatus);

router.get("/recipes", getRecipes);
router.put("/recipes/:id/status", updateRecipeStatus);
router.delete("/recipes/:id", removeRecipe);

module.exports = router;
