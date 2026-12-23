const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { validateIdParam } = require("../utils/validateId");

const {
    followUser,
    unfollowUser,
    getFollowers,
    getFollowing
} = require("../controllers/followController");

router.param("user_id", validateIdParam);

router.post("/:user_id", authMiddleware, followUser);
router.delete("/:user_id", authMiddleware, unfollowUser);

router.get("/followers", authMiddleware, getFollowers);
router.get("/following", authMiddleware, getFollowing);

module.exports = router;