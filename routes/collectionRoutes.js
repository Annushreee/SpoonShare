const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { validateIdParam } = require("../utils/validateId");

const {
    createCollection,
    getMyCollections,
    getCollectionById,
    updateCollection,
    deleteCollection,
    addRecipeToCollection,
    removeRecipeFromCollection
} = require("../controllers/collectionController");

// Collections are private, so every route needs a login
router.use(authMiddleware);

router.param("id", validateIdParam);
router.param("recipe_id", validateIdParam);

router.post("/", createCollection);
router.get("/", getMyCollections);
router.get("/:id", getCollectionById);
router.put("/:id", updateCollection);
router.delete("/:id", deleteCollection);

router.post("/:id/recipes", addRecipeToCollection);
router.delete("/:id/recipes/:recipe_id", removeRecipeFromCollection);

module.exports = router;
