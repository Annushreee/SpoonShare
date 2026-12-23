const express = require('express');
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
const app = express();

//middleware
app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/recipes", recipeRoutes); 
app.use("/api/favorites", favoriteRoutes);
app.use("/api", reviewRoutes);
app.use("/api/users", profileRoutes);
app.use("/api/follow", followRoutes);
app.use("/api/feed", feedRoutes);
app.use("/api/upload", uploadRoutes);   

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to SpoonShare API"
    });s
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


const PORT = process.env.PORT || 5000;

app.listen(PORT, () =>{
    console.log(`SpoonShare API is running on port ${PORT}`);
});