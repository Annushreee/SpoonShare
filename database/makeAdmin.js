const pool = require("../config/db");

// Makes an existing user an admin.
// Run it with: npm run make-admin your@email.com
const makeAdmin = async () => {
    try {
        const email = process.argv[2];

        if (!email) {
            console.error("Usage: npm run make-admin your@email.com");
            process.exitCode = 1;
            return;
        }

        const result = await pool.query(
            `UPDATE users
             SET role = 'admin', status = 'active', updated_at = CURRENT_TIMESTAMP
             WHERE email = $1
             RETURNING username`,
            [email]
        );

        if (result.rows.length === 0) {
            console.error("No user has that email. Register the account first.");
            process.exitCode = 1;
            return;
        }

        console.log(`${result.rows[0].username} is now an admin`);
    } catch (error) {
        console.error("Make admin failed:", error);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
};

makeAdmin();
