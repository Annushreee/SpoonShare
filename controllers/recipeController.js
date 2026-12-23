const pool = require("../config/db");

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
            image_url
        } = req.body;

        // Validate required fields
        if (!title || !ingredients || !instructions) {
            return res.status(400).json({
                success: false,
                message: "Title, ingredients and instructions are required"
            });
        }

        if (!Array.isArray(ingredients) || !Array.isArray(instructions)) {
            return res.status(400).json({
                success: false,
                message: "Ingredients and instructions must be arrays"
            });
        }

        // Insert recipe into database
        const result = await pool.query(
            `INSERT INTO recipes (
                user_id, title, description, ingredients,
                instructions, category, cuisine, prep_time,
                cook_time, servings, difficulty, image_url
            )
            VALUES (
                $1, $2, $3, $4, $5, $6,
                $7, $8, $9, $10, $11, $12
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
                image_url || null
            ]
        );

        res.status(201).json({
            success: true,
            message: "Recipe created successfully",
            recipe: result.rows[0]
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
            page = 1,
            limit = 10
        } = req.query;

        const offset = (Number(page) - 1) * Number(limit);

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
            query += ` AND recipes.title ILIKE $${index}`;
            values.push(`%${search}%`);
            index++;
        }

        if (category) {
            query += ` AND recipes.category = $${index}`;
            values.push(category);
            index++;
        }

        if (cuisine) {
            query += ` AND recipes.cuisine = $${index}`;
            values.push(cuisine);
            index++;
        }

        if (difficulty) {
            query += ` AND recipes.difficulty = $${index}`;
            values.push(difficulty);
            index++;
        }

        query += ` ORDER BY recipes.created_at DESC`;

        query += ` LIMIT $${index} OFFSET $${index + 1}`;

        values.push(Number(limit), offset);

        const result = await pool.query(query, values);

        res.status(200).json({
            success: true,
            page: Number(page),
            limit: Number(limit),
            count: result.rows.length,
            recipes: result.rows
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
            recipe: result.rows[0]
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
            image_url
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

        // Validate difficulty
        if (
            difficulty !== undefined &&
            !["Easy", "Medium", "Hard"].includes(difficulty)
        ) {
            return res.status(400).json({
                success: false,
                message: "Difficulty must be Easy, Medium or Hard"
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
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $12 AND user_id = $13
            RETURNING *`,
            [
                title ?? null,
                description ?? null,
                ingredients !== undefined ? JSON.stringify(ingredients) : null,
                instructions !== undefined ? JSON.stringify(instructions) : null,
                category ?? null,
                cuisine ?? null,
                prep_time ?? null,
                cook_time ?? null,
                servings ?? null,
                difficulty ?? null,
                image_url ?? null,
                id,
                req.user.id
            ]
        );

        res.status(200).json({
            success: true,
            message: "Recipe updated successfully",
            recipe: result.rows[0]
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