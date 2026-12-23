const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const authMiddleware = async (req, res, next) => {
    let decoded;

    try {
        const authHeader = req.headers.authorization;

        // Check if token exists
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access denied. No token provided."
            });
        }

        // Extract token
        const token = authHeader.split(" ")[1];

        // Verify token
        decoded = jwt.verify(token, process.env.JWT_SECRET);

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }

    try {
        // A token stays valid for a day, so read the current role and status
        // from the database. This makes a ban work immediately.
        const result = await pool.query(
            "SELECT id, role, status FROM users WHERE id = $1",
            [decoded.id]
        );

        const user = result.rows[0];

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "This account no longer exists"
            });
        }

        if (user.status !== "active") {
            return res.status(403).json({
                success: false,
                message: user.status === "banned"
                    ? "Your account has been banned"
                    : "Your account is waiting for admin approval"
            });
        }

        // Store user information in request
        req.user = { id: user.id, role: user.role };

    } catch (error) {
        console.error("Auth error:", error);

        // 42703 means that a column is missing
        if (error.code === "42703") {
            console.error("The database is out of date. Run: npm run db:setup");
        }

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }

    next();
};

module.exports = authMiddleware;
