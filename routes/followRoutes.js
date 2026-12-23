const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
    followUser,
    unfollowUser,
    getFollowers,
    getFollowing
} = require("../controllers/followController");

router.post("/:user_id", authMiddleware, followUser);
router.delete("/:user_id", authMiddleware, unfollowUser);

router.get("/followers", authMiddleware, getFollowers);
router.get("/following", authMiddleware, getFollowing);

module.exports = router;