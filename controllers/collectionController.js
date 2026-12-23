const pool = require("../config/db");
const { addImageUrls } = require("../utils/recipeImage");
const { isValidId } = require("../utils/validateId");

// Returns an error message, or null if valid. undefined means "not sent".
const validateCollection = ({ name, description }) => {
    if (name !== undefined &&
        (typeof name !== "string" || !name.trim() || name.trim().length > 100)) {
        return "Name must be between 1 and 100 characters";
    }

    if (description != null && typeof description !== "string") {
        return "Description must be a string";
    }

    return null;
};

// Sends the right response when a query fails
const handleError = (res, label, error) => {
    // 23505 means that a unique rule was broken
    if (error.code === "23505") {
        return res.status(409).json({
            success: false,
            message: "You already have a collection with this name"
        });
    }

    console.error(`${label} error:`, error);

    res.status(500).json({
        success: false,
        message: "Internal server error"
    });
};

const collectionNotFound = (res) =>
    res.status(404).json({
        success: false,
        message: "Collection not found"
    });

// 1. Create a collection
const createCollection = async (req, res) => {
    try {
        const { name, description } = req.body || {};

        if (name === undefined) {
            return res.status(400).json({
                success: false,
                message: "Name is required"
            });
        }

        const validationError = validateCollection({ name, description });
        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError
            });
        }

        const result = await pool.query(
            `INSERT INTO collections (user_id, name, description)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [req.user.id, name.trim(), description?.trim() || null]
        );

        res.status(201).json({
            success: true,
            message: "Collection created successfully",
            collection: result.rows[0]
        });

    } catch (error) {
        handleError(res, "Create collection", error);
    }
};

// 2. Get my collections, with the number of recipes in each
const getMyCollections = async (req, res) => {
    try {
        // LEFT JOIN keeps collections that have no recipes yet
        const result = await pool.query(
            `SELECT collections.*, COUNT(recipes.id)::INTEGER AS recipe_count
             FROM collections
             LEFT JOIN collection_recipes
                ON collection_recipes.collection_id = collections.id
             LEFT JOIN recipes
                ON recipes.id = collection_recipes.recipe_id
                AND recipes.is_published = TRUE
             WHERE collections.user_id = $1
             GROUP BY collections.id
             ORDER BY collections.created_at DESC, collections.id DESC`,
            [req.user.id]
        );

        res.status(200).json({
            success: true,
            count: result.rows.length,
            collections: result.rows
        });

    } catch (error) {
        handleError(res, "Get collections", error);
    }
};

// 3. Get one collection and its recipes
const getCollectionById = async (req, res) => {
    try {
        const collection = await pool.query(
            "SELECT * FROM collections WHERE id = $1 AND user_id = $2",
            [req.params.id, req.user.id]
        );

        if (collection.rows.length === 0) return collectionNotFound(res);

        const recipes = await pool.query(
            `SELECT recipes.*, users.username
             FROM collection_recipes
             JOIN recipes ON collection_recipes.recipe_id = recipes.id
             JOIN users ON recipes.user_id = users.id
             WHERE collection_recipes.collection_id = $1
               AND recipes.is_published = TRUE
             ORDER BY collection_recipes.added_at DESC, recipes.id DESC`,
            [req.params.id]
        );

        res.status(200).json({
            success: true,
            collection: {
                ...collection.rows[0],
                recipe_count: recipes.rows.length,
                recipes: await addImageUrls(recipes.rows)
            }
        });

    } catch (error) {
        handleError(res, "Get collection", error);
    }
};

// 4. Rename a collection or change its description
const updateCollection = async (req, res) => {
    try {
        const { name, description } = req.body || {};

        if (name === undefined && description === undefined) {
            return res.status(400).json({
                success: false,
                message: "Send a name or a description to update"
            });
        }

        const validationError = validateCollection({ name, description });
        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError
            });
        }

        const result = await pool.query(
            `UPDATE collections
             SET name = COALESCE($1, name),
                 description = CASE WHEN $2 THEN $3 ELSE description END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $4 AND user_id = $5
             RETURNING *`,
            [
                name?.trim() ?? null,
                description !== undefined, // null or "" clears the description
                description?.trim() || null,
                req.params.id,
                req.user.id
            ]
        );

        if (result.rows.length === 0) return collectionNotFound(res);

        res.status(200).json({
            success: true,
            message: "Collection updated successfully",
            collection: result.rows[0]
        });

    } catch (error) {
        handleError(res, "Update collection", error);
    }
};

// 5. Delete a collection. Its recipes stay in the user's favorites.
const deleteCollection = async (req, res) => {
    try {
        const result = await pool.query(
            "DELETE FROM collections WHERE id = $1 AND user_id = $2 RETURNING id",
            [req.params.id, req.user.id]
        );

        if (result.rows.length === 0) return collectionNotFound(res);

        res.status(200).json({
            success: true,
            message: "Collection deleted successfully"
        });

    } catch (error) {
        handleError(res, "Delete collection", error);
    }
};

// 6. Add a recipe to a collection. It is saved as a favorite too.
const addRecipeToCollection = async (req, res) => {
    try {
        const { recipe_id } = req.body || {};

        if (!isValidId(recipe_id)) {
            return res.status(400).json({
                success: false,
                message: "A valid recipe_id is required"
            });
        }

        const collection = await pool.query(
            "SELECT id FROM collections WHERE id = $1 AND user_id = $2",
            [req.params.id, req.user.id]
        );

        if (collection.rows.length === 0) return collectionNotFound(res);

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

        // One statement does both inserts, so either both happen or neither does
        const result = await pool.query(
            `WITH saved_favorite AS (
                INSERT INTO favorites (user_id, recipe_id)
                VALUES ($1, $3)
                ON CONFLICT (user_id, recipe_id) DO NOTHING
             )
             INSERT INTO collection_recipes (collection_id, recipe_id)
             VALUES ($2, $3)
             ON CONFLICT (collection_id, recipe_id) DO NOTHING
             RETURNING *`,
            [req.user.id, req.params.id, recipe_id]
        );

        if (result.rows.length === 0) {
            return res.status(409).json({
                success: false,
                message: "Recipe is already in this collection"
            });
        }

        res.status(201).json({
            success: true,
            message: "Recipe added to collection"
        });

    } catch (error) {
        handleError(res, "Add recipe to collection", error);
    }
};

// 7. Remove a recipe from a collection. It stays in favorites.
const removeRecipeFromCollection = async (req, res) => {
    try {
        // The join to collections checks that the collection belongs to this user
        const result = await pool.query(
            `DELETE FROM collection_recipes
             USING collections
             WHERE collection_recipes.collection_id = collections.id
               AND collections.id = $1
               AND collections.user_id = $2
               AND collection_recipes.recipe_id = $3
             RETURNING collection_recipes.recipe_id`,
            [req.params.id, req.user.id, req.params.recipe_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Recipe not found in this collection"
            });
        }

        res.status(200).json({
            success: true,
            message: "Recipe removed from collection"
        });

    } catch (error) {
        handleError(res, "Remove recipe from collection", error);
    }
};

module.exports = {
    createCollection,
    getMyCollections,
    getCollectionById,
    updateCollection,
    deleteCollection,
    addRecipeToCollection,
    removeRecipeFromCollection
};
