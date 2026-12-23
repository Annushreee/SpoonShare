const pool = require("../config/db");
const { addImageUrls } = require("../utils/recipeImage");

// Recipes a user has contributed
const findRecipesByUser = async (userId) => {
    const result = await pool.query(
        `SELECT * FROM recipes
         WHERE user_id = $1 AND is_published = TRUE
         ORDER BY created_at DESC`,
        [userId]
    );

    return addImageUrls(result.rows);
};

// Recipes a user has saved as favorites
const findFavoritesByUser = async (userId) => {
    const result = await pool.query(
        `SELECT recipes.*, users.username
         FROM favorites
         JOIN recipes ON favorites.recipe_id = recipes.id
         JOIN users ON recipes.user_id = users.id
         WHERE favorites.user_id = $1 AND recipes.is_published = TRUE
         ORDER BY favorites.created_at DESC`,
        [userId]
    );

    return addImageUrls(result.rows);
};

// 1. Get logged-in user's profile
const getMyProfile = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, username, email, full_name,
                    profile_image, bio, role, created_at
             FROM users
             WHERE id = $1`,
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const recipes = await findRecipesByUser(req.user.id);
        const favorites = await findFavoritesByUser(req.user.id);

        res.status(200).json({
            success: true,
            profile: {
                ...result.rows[0],
                recipe_count: recipes.length,
                recipes,
                favorites
            }
        });

    } catch (error) {
        console.error("Get profile error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// 2. Update logged-in user's profile
const updateMyProfile = async (req, res) => {
    try {
        const { username, full_name, bio, profile_image } = req.body;

        const fields = {
            username,
            full_name,
            bio,
            profile_image
        };

        const updates = [];
        const values = [];
        let index = 1;

        for (const [field, value] of Object.entries(fields)) {
            if (value !== undefined) {
                if (typeof value !== "string") {
                    return res.status(400).json({
                        success: false,
                        message: `${field} must be a string`
                    });
                }

                if (field === "username" &&
                    (value.trim().length === 0 || value.length > 50)) {
                    return res.status(400).json({
                        success: false,
                        message: "Username must be between 1 and 50 characters"
                    });
                }

                if (field === "full_name" && value.length > 100) {
                    return res.status(400).json({
                        success: false,
                        message: "Full name cannot exceed 100 characters"
                    });
                }

                values.push(value.trim() === "" ? null : value.trim());
                updates.push(`${field} = $${index}`);
                index++;
            }
        }

        if (updates.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No profile fields provided"
            });
        }

        updates.push("updated_at = CURRENT_TIMESTAMP");

        values.push(req.user.id);

        const query = `
            UPDATE users
            SET ${updates.join(", ")}
            WHERE id = $${index}
            RETURNING id, username, email, full_name,
                      profile_image, bio, role, created_at
        `;

        const result = await pool.query(query, values);

        res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            profile: result.rows[0]
        });

    } catch (error) {
        console.error("Update profile error:", error);

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Username is already taken"
            });
        }

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// 3. Get another user's public profile
const getUserProfile = async (req, res) => {
    try {
        const { username } = req.params;

        const result = await pool.query(
            `SELECT id, username, full_name, profile_image, bio, created_at
             FROM users
             WHERE username = $1`,
            [username]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const recipes = await findRecipesByUser(result.rows[0].id);

        res.status(200).json({
            success: true,
            profile: {
                ...result.rows[0],
                recipe_count: recipes.length,
                recipes
            }
        });

    } catch (error) {
        console.error("Get user profile error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// 4. Get the favorite recipes of a user I follow
const getUserFavorites = async (req, res) => {
    try {
        const { username } = req.params;

        const result = await pool.query(
            `SELECT
                users.id,
                EXISTS (
                    SELECT 1 FROM follows
                    WHERE follower_id = $2 AND following_id = users.id
                ) AS is_following
             FROM users
             WHERE users.username = $1`,
            [username, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const user = result.rows[0];

        if (!user.is_following && user.id !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "Follow this user to see their favorite recipes"
            });
        }

        const favorites = await findFavoritesByUser(user.id);

        res.status(200).json({
            success: true,
            count: favorites.length,
            favorites
        });

    } catch (error) {
        console.error("Get user favorites error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


module.exports = {
    getMyProfile,
    updateMyProfile,
    getUserProfile,
    getUserFavorites
};