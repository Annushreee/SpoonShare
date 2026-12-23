// Route IDs arrive as text. Reject anything that is not a whole number,
// so that /collections/abc returns a clear 400 instead of a database error.
const isValidId = (id) => /^[1-9]\d{0,8}$/.test(String(id));

// For router.param(): checks the ID before the controller runs
const validateIdParam = (req, res, next, id, name) => {
    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: `${name} must be a positive whole number`
        });
    }

    next();
};

module.exports = { isValidId, validateIdParam };
