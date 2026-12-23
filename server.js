const express = require('express');
const path = require('path');
const cors = require('cors');
require('dotenv').config();
const pool = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const authMiddleware = require("./middleware/authMiddleware");
const recipeRoutes = require("./routes/recipeRoutes");
const favoriteRoutes = require("./routes/favoriteRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const profileRoutes = require("./routes/profileRoutes");
const followRoutes = require("./routes/followRoutes");
const feedRoutes = require("./routes/feedRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const collectionRoutes = require("./routes/collectionRoutes");
const adminRoutes = require("./routes/adminRoutes");
const app = express();

//middleware
app.use(cors());
app.use(express.json());
// Serve the frontend. Opening / returns public/index.html
app.use(express.static(path.join(__dirname, "public")));
app.use("/api/auth", authRoutes);
app.use("/api/recipes", recipeRoutes); 
app.use("/api/favorites", favoriteRoutes);
app.use("/api", reviewRoutes);
app.use("/api/users", profileRoutes);
app.use("/api/follow", followRoutes);
app.use("/api/feed", feedRoutes);
app.use("/api/upload", uploadRoutes);   
app.use("/api/collections", collectionRoutes);
app.use("/api/admin", adminRoutes);

app.get("/api", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to SpoonShare API"
    });
});

app.get("/api/test-db", async(req, res)=>{
    try{
        const result = await pool.query("SELECT NOW()");

        res.json({
            success: true,
            message: "Database connection successful",
            data: result.rows[0]
        });
    }catch(error){
        console.error("Database connection error:", error);
        res.status(500).json({
            success: false,
            message: "Database connection failed"
           
        });
        console.log(error);
    }
});
app.get("/api/protected", authMiddleware, (req, res) => {
    res.status(200).json({
        success: true,
        message: "You accessed a protected route!",
        user: req.user
    });
});


// Return upload and invalid JSON errors as JSON instead of an HTML page
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    const status = err.name === "MulterError" ? 400 : err.status || 500;
    if (status >= 500) console.error("Unexpected error:", err);

    res.status(status).json({
        success: false,
        message: status >= 500 ? "Internal server error" : err.message
    });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () =>{
    console.log(`SpoonShare API is running on port ${PORT}`);
});