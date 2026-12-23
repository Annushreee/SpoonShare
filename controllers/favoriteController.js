const pool = require("../config/db");
const { addImageUrls } = require("../utils/recipeImage");
const { isValidId } = require("../utils/validateId");

// Add recipe to favorites
const addFavorite = async (req, res) => {
    try {
        const { recipe_id } = req.body;
        const user_id = req.user.id;

        if (!recipe_id) {
            return res.status(400).json({
                success: false,
                message: "Recipe ID is required"
            });
        }

        if (!isValidId(recipe_id)) {
            return res.status(400).json({
                success: false,
                message: "recipe_id must be a positive whole number"
            });
        }

        const recipe = await pool.query(
            "SELECT id FROM recipes WHERE id = $1 AND is_published = TRUE",
            [recipe_id]
        );

        if (recipe.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Recipe not found"
            });
        }

        const result = await pool.query(
            `INSERT INTO favorites (user_id, recipe_id)
             VALUES ($1, $2)
             ON CONFLICT (user_id, recipe_id) DO NOTHING
             RETURNING *`,
            [user_id, recipe_id]
        );

        if (result.rows.length === 0) {
            return res.status(409).json({
                success: false,
                message: "Recipe already added to favorites"
            });
        }

        res.status(201).json({
            success: true,
            message: "Recipe added to favorites",
            favorite: result.rows[0]
        });

    } catch (error) {
        console.error("Add favorite error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// Get user's favorite recipes
const getFavorites = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT recipes.*, users.username
             FROM favorites
             JOIN recipes ON favorites.recipe_id = recipes.id
             JOIN users ON recipes.user_id = users.id
             WHERE favorites.user_id = $1 AND recipes.is_published = TRUE
             ORDER BY favorites.created_at DESC`,
            [req.user.id]
        );

        res.status(200).json({
            success: true,
            count: result.rows.length,
            favorites: await addImageUrls(result.rows)
        });

    } catch (error) {
        console.error("Get favorites error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// Remove recipe from favorites, and from the user's collections
const removeFavorite = async (req, res) => {
    try {
        const { recipe_id } = req.params;

        const result = await pool.query(
            `WITH removed_from_collections AS (
                DELETE FROM collection_recipes
                USING collections
                WHERE collection_recipes.collection_id = collections.id
                  AND collections.user_id = $1
                  AND collection_recipes.recipe_id = $2
             )
             DELETE FROM favorites
             WHERE user_id = $1 AND recipe_id = $2
             RETURNING *`,
            [req.user.id, recipe_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Favorite not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Recipe removed from favorites"
        });

    } catch (error) {
        console.error("Remove favorite error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

module.exports = {
    addFavorite,
    getFavorites,
    removeFavorite
};