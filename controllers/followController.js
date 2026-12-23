const pool = require("../config/db");

// 1. Follow a user
const followUser = async (req, res) => {
    try {
        const { user_id } = req.params;
        const follower_id = req.user.id;

        if (Number(user_id) === Number(follower_id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot follow yourself"
            });
        }

        const user = await pool.query(
            "SELECT id FROM users WHERE id = $1",
            [user_id]
        );

        if (user.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const result = await pool.query(
            `INSERT INTO follows (follower_id, following_id)
             VALUES ($1, $2)
             ON CONFLICT (follower_id, following_id) DO NOTHING
             RETURNING *`,
            [follower_id, user_id]
        );

        if (result.rows.length === 0) {
            return res.status(409).json({
                success: false,
                message: "You are already following this user"
            });
        }

        res.status(201).json({
            success: true,
            message: "User followed successfully",
            follow: result.rows[0]
        });

    } catch (error) {
        console.error("Follow user error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// 2. Unfollow a user
const unfollowUser = async (req, res) => {
    try {
        const { user_id } = req.params;

        const result = await pool.query(
            `DELETE FROM follows
             WHERE follower_id = $1 AND following_id = $2
             RETURNING *`,
            [req.user.id, user_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "You are not following this user"
            });
        }

        res.status(200).json({
            success: true,
            message: "User unfollowed successfully"
        });

    } catch (error) {
        console.error("Unfollow user error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// 3. Get my followers
const getFollowers = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT users.id, users.username, users.full_name,
                    users.profile_image
             FROM follows
             JOIN users ON follows.follower_id = users.id
             WHERE follows.following_id = $1
             ORDER BY follows.created_at DESC`,
            [req.user.id]
        );

        res.status(200).json({
            success: true,
            count: result.rows.length,
            followers: result.rows
        });

    } catch (error) {
        console.error("Get followers error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// 4. Get users I follow
const getFollowing = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT users.id, users.username, users.full_name,
                    users.profile_image
             FROM follows
             JOIN users ON follows.following_id = users.id
             WHERE follows.follower_id = $1
             ORDER BY follows.created_at DESC`,
            [req.user.id]
        );

        res.status(200).json({
            success: true,
            count: result.rows.length,
            following: result.rows
        });

    } catch (error) {
        console.error("Get following error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


module.exports = {
    followUser,
    unfollowUser,
    getFollowers,
    getFollowing
};