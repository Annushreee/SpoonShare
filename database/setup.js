const fs = require("fs");
const path = require("path");
const pool = require("../config/db");

// Creates any missing tables and columns from schema.sql
const setupDatabase = async () => {
    try {
        const sql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
        await pool.query(sql);
        console.log("Database is ready");
    } catch (error) {
        console.error("Database setup failed:", error);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
};

setupDatabase();
