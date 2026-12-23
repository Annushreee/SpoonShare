const pool = require("../config/db");
const { addImageUrl, addImageUrls } = require("../utils/recipeImage");

const USER_STATUSES = ["active", "pending", "banned"];

const serverError = (res, label, error) => {
    console.error(`${label} error:`, error);

    res.status(500).json({
        success: false,
        message: "Internal server error"
    });
};

const getPagination = (query) => {
    const page = Math.min(1000000, Math.max(1, Math.floor(Number(query.page)) || 1));
    const limit = Math.min(50, Math.max(1, Math.floor(Number(query.limit)) || 10));

    return { page, limit, offset: (page - 1) * limit };
};

// Escape % and _ because they are wildcards in ILIKE. null means "no search".
const getSearchPattern = (search) =>
    search ? `%${String(search).trim().replace(/[\\%_]/g, "\\$&")}%` : null;

// 1. List users. Optional: search, status, page, limit
const getUsers = async (req, res) => {
    try {
        const { search, status } = req.query;
        const { page, limit, offset } = getPagination(req.query);

        if (status !== undefined && !USER_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Status must be one of: ${USER_STATUSES.join(", ")}`
            });
        }

        // A filter that is null is skipped
        const where = `
            WHERE ($1::text IS NULL OR username ILIKE $1
                   OR email ILIKE $1 OR full_name ILIKE $1)
              AND ($2::text IS NULL OR status = $2)`;
        const filters = [getSearchPattern(search), status ?? null];

        const total = await pool.query(
            `SELECT COUNT(*)::INTEGER AS total FROM users ${where}`,
            filters
        );

        // Columns are listed by name so that password_hash is never sent
        const result = await pool.query(
            `SELECT id, username, email, full_name, role, status, created_at,
                    (SELECT COUNT(*)::INTEGER FROM recipes
                     WHERE recipes.user_id = users.id) AS recipe_count
             FROM users ${where}
             ORDER BY created_at DESC, id DESC
             LIMIT $3 OFFSET $4`,
            [...filters, limit, offset]
        );

        res.status(200).json({
            success: true,
            page,
            limit,
            total: total.rows[0].total,
            count: result.rows.length,
            users: result.rows
        });

    } catch (error) {
        serverError(res, "Admin get users", error);
    }
};

// 2. Approve ("active") or ban ("banned") a user
const updateUserStatus = async (req, res) => {
    try {
        const { status } = req.body || {};

        if (!["active", "banned"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be active or banned"
            });
        }

        const existingUser = await pool.query(
            "SELECT role FROM users WHERE id = $1",
            [req.params.id]
        );

        if (existingUser.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        // This also stops admins from locking themselves out
        if (existingUser.rows[0].role === "admin") {
            return res.status(403).json({
                success: false,
                message: "The status of an admin account cannot be changed"
            });
        }

        const result = await pool.query(
            `UPDATE users
             SET status = $1, updated_at = CURRENT_TIMESTAMP
             WHERE id = $2
             RETURNING id, username, email, role, status`,
            [status, req.params.id]
        );

        res.status(200).json({
            success: true,
            message: status === "banned" ? "User banned" : "User approved",
            user: result.rows[0]
        });

    } catch (error) {
        serverError(res, "Admin update user status", error);
    }
};

// 3. List all recipes, including hidden ones.
// Optional: search, status (published or hidden), page, limit
const getRecipes = async (req, res) => {
    try {
        const { search, status } = req.query;
        const { page, limit, offset } = getPagination(req.query);

        if (status !== undefined && !["published", "hidden"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be published or hidden"
            });
        }

        const from = `
            FROM recipes
            JOIN users ON recipes.user_id = users.id
            WHERE ($1::text IS NULL OR recipes.title ILIKE $1
                   OR recipes.description ILIKE $1 OR users.username ILIKE $1)
              AND ($2::boolean IS NULL OR recipes.is_published = $2)`;
        const filters = [
            getSearchPattern(search),
            status === undefined ? null : status === "published"
        ];

        const total = await pool.query(
            `SELECT COUNT(*)::INTEGER AS total ${from}`,
            filters
        );

        const result = await pool.query(
            `SELECT recipes.*, users.username ${from}
             ORDER BY recipes.created_at DESC, recipes.id DESC
             LIMIT $3 OFFSET $4`,
            [...filters, limit, offset]
        );

        res.status(200).json({
            success: true,
            page,
            limit,
            total: total.rows[0].total,
            count: result.rows.length,
            recipes: await addImageUrls(result.rows)
        });

    } catch (error) {
        serverError(res, "Admin get recipes", error);
    }
};

// 4. Hide a recipe (is_published: false) or show it again (true)
const updateRecipeStatus = async (req, res) => {
    try {
        const { is_published } = req.body || {};

        if (typeof is_published !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "is_published must be true or false"
            });
        }

        const result = await pool.query(
            `UPDATE recipes
             SET is_published = $1, updated_at = CURRENT_TIMESTAMP
             WHERE id = $2
             RETURNING *`,
            [is_published, req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Recipe not found"
            });
        }

        res.status(200).json({
            success: true,
            message: is_published ? "Recipe is visible again" : "Recipe hidden",
            recipe: await addImageUrl(result.rows[0])
        });

    } catch (error) {
        serverError(res, "Admin update recipe status", error);
    }
};

// 5. Delete any user's recipe permanently
const removeRecipe = async (req, res) => {
    try {
        const result = await pool.query(
            "DELETE FROM recipes WHERE id = $1 RETURNING id, title",
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Recipe not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Recipe removed",
            recipe: result.rows[0]
        });

    } catch (error) {
        serverError(res, "Admin remove recipe", error);
    }
};

module.exports = {
    getUsers,
    updateUserStatus,
    getRecipes,
    updateRecipeStatus,
    removeRecipe
};
