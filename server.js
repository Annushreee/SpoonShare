const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

//middleware
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to SpoonShare API"
    });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () =>{
    console.log(`SpoonShare API is running on port ${PORT}`);
});