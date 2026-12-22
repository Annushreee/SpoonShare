const express = require("express");
const router = express.Router();

const authController = require("../controllers/authController");

console.log("Auth Controller:", authController);

router.post("/register", authController.registerUser);
router.post("/login", authController.loginUser);

module.exports = router;