const pool = require("../config/db");

// 1. Add a review
const addReview = async (req, res) => {
    try {
        const { recipe_id } = req.params;
        const { rating, comment } = req.body;
        const user_id = req.user.id;

        if (!rating || rating < 1 || rating > 5 || !Number.isInteger(Number(rating))) {
            return res.status(400).json({
                success: false,
                message: "Rating must be between 1 and 5"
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
            `INSERT INTO reviews (user_id, recipe_id, rating, comment)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (user_id, recipe_id) DO NOTHING
             RETURNING *`,
            [user_id, recipe_id, Number(rating), comment || null]
        );

        if (result.rows.length === 0) {
            return res.status(409).json({
                success: false,
                message: "You have already reviewed this recipe"
            });
        }

        res.status(201).json({
            success: true,
            message: "Review added successfully",
            review: result.rows[0]
        });

    } catch (error) {
        console.error("Add review error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// 2. Get reviews for a recipe
const getRecipeReviews = async (req, res) => {
    try {
        const { recipe_id } = req.params;

        // Reviews of a hidden recipe are hidden too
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
            `SELECT reviews.*, users.username, users.profile_image
             FROM reviews
             JOIN users ON reviews.user_id = users.id
             WHERE reviews.recipe_id = $1
             ORDER BY reviews.created_at DESC`,
            [recipe_id]
        );

        res.status(200).json({
            success: true,
            count: result.rows.length,
            reviews: result.rows
        });

    } catch (error) {
        console.error("Get reviews error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// 3. Update your review
const updateReview = async (req, res) => {
    try {
        const { id } = req.params;
        const { rating, comment } = req.body;

        if (rating !== undefined &&
            (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5)) {
            return res.status(400).json({
                success: false,
                message: "Rating must be between 1 and 5"
            });
        }

        const result = await pool.query(
            `UPDATE reviews
             SET rating = COALESCE($1, rating),
                 comment = COALESCE($2, comment),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $3 AND user_id = $4
             RETURNING *`,
            [rating ?? null, comment ?? null, id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Review not found or you are not authorized"
            });
        }

        res.status(200).json({
            success: true,
            message: "Review updated successfully",
            review: result.rows[0]
        });

    } catch (error) {
        console.error("Update review error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// 4. Delete your review
const deleteReview = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `DELETE FROM reviews
             WHERE id = $1 AND user_id = $2
             RETURNING *`,
            [id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Review not found or you are not authorized"
            });
        }

        res.status(200).json({
            success: true,
            message: "Review deleted successfully"
        });

    } catch (error) {
        console.error("Delete review error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


module.exports = {
    addReview,
    getRecipeReviews,
    updateReview,
    deleteReview
};