const pool = require("../config/db");
const { addImageUrl } = require("../utils/recipeImage");

// Get new recipes and reviews from users I follow
const getActivityFeed = async (req, res) => {
    try {
        const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);
        const limit = Math.min(50, Math.max(1, Math.floor(Number(req.query.limit)) || 10));
        const offset = (page - 1) * limit;

        // The first SELECT finds new recipes and the second finds reviews.
        // UNION ALL joins them into one list, sorted by date.
        const result = await pool.query(
            `SELECT
                'new_recipe' AS type,
                recipes.created_at,
                users.id AS user_id,
                users.username,
                users.full_name,
                users.profile_image AS user_profile_image,
                recipes.id AS recipe_id,
                recipes.title AS recipe_title,
                recipes.description AS recipe_description,
                recipes.image_key,
                recipes.image_url,
                NULL::INTEGER AS review_id,
                NULL::INTEGER AS rating,
                NULL::TEXT AS comment
             FROM follows
             JOIN recipes ON follows.following_id = recipes.user_id
             JOIN users ON recipes.user_id = users.id
             WHERE follows.follower_id = $1
               AND recipes.is_published = TRUE

             UNION ALL

             SELECT
                'review' AS type,
                reviews.created_at,
                users.id,
                users.username,
                users.full_name,
                users.profile_image,
                recipes.id,
                recipes.title,
                recipes.description,
                recipes.image_key,
                recipes.image_url,
                reviews.id,
                reviews.rating,
                reviews.comment
             FROM follows
             JOIN reviews ON follows.following_id = reviews.user_id
             JOIN users ON reviews.user_id = users.id
             JOIN recipes ON reviews.recipe_id = recipes.id
             WHERE follows.follower_id = $1
               AND recipes.is_published = TRUE

             ORDER BY created_at DESC, type, recipe_id DESC, review_id DESC
             LIMIT $2 OFFSET $3`,
            [req.user.id, limit, offset]
        );

        const feed = await Promise.all(result.rows.map(addImageUrl));

        res.status(200).json({
            success: true,
            page,
            limit,
            count: feed.length,
            feed
        });

    } catch (error) {
        console.error("Activity feed error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

module.exports = { getActivityFeed };
