const pool = require("../config/db");

// Get recipes from users I follow
const getActivityFeed = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
        const offset = (page - 1) * limit;

        const result = await pool.query(
            `SELECT
                recipes.*,
                users.username,
                users.full_name,
                users.profile_image AS user_profile_image
             FROM follows
             JOIN recipes
                ON follows.following_id = recipes.user_id
             JOIN users
                ON recipes.user_id = users.id
             WHERE follows.follower_id = $1
               AND recipes.is_published = TRUE
             ORDER BY recipes.created_at DESC
             LIMIT $2 OFFSET $3`,
            [req.user.id, limit, offset]
        );

        res.status(200).json({
            success: true,
            page,
            limit,
            count: result.rows.length,
            feed: result.rows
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