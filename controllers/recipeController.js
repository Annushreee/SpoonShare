const pool = require("../config/db");
const {
    isValidImageKey,
    addImageUrl,
    addImageUrls
} = require("../utils/recipeImage");

const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const DIETARY_PREFERENCES = [
    "vegetarian", "vegan", "gluten-free", "dairy-free", "nut-free"
];

// Checks shared by create and update. Returns an error message, or null if valid.
const validateRecipe = (recipe) => {
    const {
        title, ingredients, instructions,
        difficulty, dietary_preferences, image_key
    } = recipe;

    // undefined means "not sent", which is fine when updating
    if (title !== undefined && (typeof title !== "string" || !title.trim())) {
        return "Title cannot be empty";
    }

    if ((ingredients !== undefined && !Array.isArray(ingredients)) ||
        (instructions !== undefined && !Array.isArray(instructions))) {
        return "Ingredients and instructions must be arrays";
    }

    for (const field of ["prep_time", "cook_time", "servings"]) {
        const value = recipe[field];

        if (value != null && value !== "" && !/^\d{1,6}$/.test(String(value))) {
            return `${field} must be a whole number`;
        }
    }

    if (difficulty && !DIFFICULTIES.includes(difficulty)) {
        return "Difficulty must be Easy, Medium or Hard";
    }

    if (dietary_preferences != null && (
        !Array.isArray(dietary_preferences) ||
        !dietary_preferences.every((diet) => DIETARY_PREFERENCES.includes(diet))
    )) {
        return `Dietary preferences must be an array of: ${DIETARY_PREFERENCES.join(", ")}`;
    }

    if (image_key != null && !isValidImageKey(image_key)) {
        return "image_key must be the key returned by the upload API";
    }

    return null;
};

// An empty form field counts as "no value"
const emptyToNull = (value) => (value === "" ? null : value ?? null);

const createRecipe = async (req, res) => {
    try {
        const {
            title,
            description,
            ingredients,
            instructions,
            category,
            cuisine,
            prep_time,
            cook_time,
            servings,
            difficulty,
            image_url,
            image_key,
            dietary_preferences
        } = req.body;

        // Validate required fields
        if (!title || !ingredients || !instructions) {
            return res.status(400).json({
                success: false,
                message: "Title, ingredients and instructions are required"
            });
        }

        const validationError = validateRecipe(req.body);
        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError
            });
        }

        // Insert recipe into database
        const result = await pool.query(
            `INSERT INTO recipes (
                user_id, title, description, ingredients,
                instructions, category, cuisine, prep_time,
                cook_time, servings, difficulty, image_url,
                image_key, dietary_preferences
            )
            VALUES (
                $1, $2, $3, $4, $5, $6,
                $7, $8, $9, $10, $11, $12, $13, $14
            )
            RETURNING *`,
            [
                req.user.id,
                title,
                description || null,
                JSON.stringify(ingredients),
                JSON.stringify(instructions),
                category || null,
                cuisine || null,
                prep_time || null,
                cook_time || null,
                servings || null,
                difficulty || null,
                image_url || null,
                image_key || null,
                dietary_preferences || []
            ]
        );

        res.status(201).json({
            success: true,
            message: "Recipe created successfully",
            recipe: await addImageUrl(result.rows[0])
        });

    } catch (error) {
        console.error("Create recipe error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const getAllRecipes = async (req, res) => {
    try {
        const {
            search,
            category,
            cuisine,
            difficulty,
            dietary,
            max_prep_time
        } = req.query;

        const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);
        const limit = Math.min(50, Math.max(1, Math.floor(Number(req.query.limit)) || 10));
        const offset = (page - 1) * limit;

        // "vegan,gluten-free" becomes ["vegan", "gluten-free"]
        const diets = dietary
            ? String(dietary).toLowerCase().split(",").map((diet) => diet.trim())
            : [];

        if (!diets.every((diet) => DIETARY_PREFERENCES.includes(diet))) {
            return res.status(400).json({
                success: false,
                message: `Dietary must be one or more of: ${DIETARY_PREFERENCES.join(", ")}`
            });
        }

        if (max_prep_time !== undefined && !/^\d{1,6}$/.test(max_prep_time)) {
            return res.status(400).json({
                success: false,
                message: "max_prep_time must be a number of minutes"
            });
        }

        let query = `
            SELECT
                recipes.*,
                users.username,
                users.profile_image
            FROM recipes
            JOIN users ON recipes.user_id = users.id
            WHERE recipes.is_published = TRUE
        `;

        const values = [];
        let index = 1;

        if (search) {
            // Every word must appear somewhere in the recipe, in any order
            for (const word of String(search).trim().split(/\s+/)) {
                query += ` AND (
                    recipes.title ILIKE $${index}
                    OR recipes.description ILIKE $${index}
                    OR recipes.category ILIKE $${index}
                    OR recipes.cuisine ILIKE $${index}
                    OR EXISTS (
                        SELECT 1
                        FROM jsonb_path_query(recipes.ingredients, 'strict $.**') AS item
                        WHERE jsonb_typeof(item) = 'string'
                          AND item #>> '{}' ILIKE $${index}
                    )
                )`;
                // Escape % and _ because they are wildcards in ILIKE
                values.push(`%${word.replace(/[\\%_]/g, "\\$&")}%`);
                index++;
            }
        }

        if (category) {
            query += ` AND LOWER(recipes.category) = LOWER($${index})`;
            values.push(category);
            index++;
        }

        if (cuisine) {
            query += ` AND LOWER(recipes.cuisine) = LOWER($${index})`;
            values.push(cuisine);
            index++;
        }

        if (difficulty) {
            query += ` AND LOWER(recipes.difficulty) = LOWER($${index})`;
            values.push(difficulty);
            index++;
        }

        for (const diet of diets) {
            // Vegan recipes are vegetarian too. && means "has any of these".
            query += ` AND recipes.dietary_preferences && $${index}::text[]`;
            values.push(diet === "vegetarian" ? ["vegetarian", "vegan"] : [diet]);
            index++;
        }

        if (max_prep_time !== undefined) {
            query += ` AND recipes.prep_time <= $${index}`;
            values.push(Number(max_prep_time));
            index++;
        }

        query += ` ORDER BY recipes.created_at DESC, recipes.id DESC`;

        query += ` LIMIT $${index} OFFSET $${index + 1}`;

        values.push(limit, offset);

        const result = await pool.query(query, values);

        res.status(200).json({
            success: true,
            page,
            limit,
            count: result.rows.length,
            recipes: await addImageUrls(result.rows)
        });

    } catch (error) {
        console.error("Get recipes error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const getRecipeById = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `SELECT 
                recipes.*,
                users.username,
                users.profile_image
             FROM recipes
             JOIN users ON recipes.user_id = users.id
             WHERE recipes.id = $1
             AND recipes.is_published = TRUE`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Recipe not found"
            });
        }

        res.status(200).json({
            success: true,
            recipe: await addImageUrl(result.rows[0])
        });

    } catch (error) {
        console.error("Get recipe error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const updateRecipe = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            title,
            description,
            ingredients,
            instructions,
            category,
            cuisine,
            prep_time,
            cook_time,
            servings,
            difficulty,
            image_url,
            image_key,
            dietary_preferences
        } = req.body;

        // Check if recipe exists and belongs to logged-in user
        const existingRecipe = await pool.query(
            "SELECT * FROM recipes WHERE id = $1 AND user_id = $2",
            [id, req.user.id]
        );

        if (existingRecipe.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Recipe not found or you are not authorized to update it"
            });
        }

        const validationError = validateRecipe(req.body);
        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError
            });
        }

        // Update recipe
        const result = await pool.query(
            `UPDATE recipes SET
                title = COALESCE($1, title),
                description = COALESCE($2, description),
                ingredients = COALESCE($3::jsonb, ingredients),
                instructions = COALESCE($4::jsonb, instructions),
                category = COALESCE($5, category),
                cuisine = COALESCE($6, cuisine),
                prep_time = COALESCE($7, prep_time),
                cook_time = COALESCE($8, cook_time),
                servings = COALESCE($9, servings),
                difficulty = COALESCE($10, difficulty),
                image_url = COALESCE($11, image_url),
                image_key = CASE WHEN $12 THEN $13 ELSE image_key END,
                dietary_preferences = COALESCE($14::text[], dietary_preferences),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $15 AND user_id = $16
            RETURNING *`,
            [
                title ?? null,
                description ?? null,
                ingredients !== undefined ? JSON.stringify(ingredients) : null,
                instructions !== undefined ? JSON.stringify(instructions) : null,
                category ?? null,
                cuisine ?? null,
                emptyToNull(prep_time),
                emptyToNull(cook_time),
                emptyToNull(servings),
                difficulty || null,
                image_url ?? null,
                image_key !== undefined, // null removes the image
                image_key ?? null,
                dietary_preferences ?? null,
                id,
                req.user.id
            ]
        );

        res.status(200).json({
            success: true,
            message: "Recipe updated successfully",
            recipe: await addImageUrl(result.rows[0])
        });

    } catch (error) {
        console.error("Update recipe error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};
const deleteRecipe = async (req, res) => {
    try {
        const { id } = req.params;

        // Check recipe ownership
        const existingRecipe = await pool.query(
            "SELECT id FROM recipes WHERE id = $1 AND user_id = $2",
            [id, req.user.id]
        );

        if (existingRecipe.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Recipe not found or you are not authorized to delete it"
            });
        }

        // Delete recipe
        await pool.query(
            "DELETE FROM recipes WHERE id = $1 AND user_id = $2",
            [id, req.user.id]
        );

        res.status(200).json({
            success: true,
            message: "Recipe deleted successfully"
        });

    } catch (error) {
        console.error("Delete recipe error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

module.exports = { createRecipe, getAllRecipes, getRecipeById, updateRecipe, deleteRecipe };