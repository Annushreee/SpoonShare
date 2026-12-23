const { GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const s3 = require("../config/s3");

// Matches only the keys that the upload API creates
const IMAGE_KEY_PATTERN = /^recipes\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

const isValidImageKey = (key) =>
    typeof key === "string" && IMAGE_KEY_PATTERN.test(key);

// The bucket is private, so create a link that can only view the image, for 1 hour
const getImageViewUrl = (key) =>
    getSignedUrl(
        s3,
        new GetObjectCommand({ Bucket: process.env.AWS_S3_BUCKET, Key: key }),
        { expiresIn: 3600 }
    );

// Fill in image_url for recipes that have an uploaded image
const addImageUrl = async (recipe) => {
    if (!recipe.image_key) return recipe;

    try {
        return { ...recipe, image_url: await getImageViewUrl(recipe.image_key) };
    } catch (error) {
        // An image problem should not stop the recipe from loading
        console.error("Image URL error:", error);
        return { ...recipe, image_url: null };
    }
};

const addImageUrls = (recipes) => Promise.all(recipes.map(addImageUrl));

module.exports = { isValidImageKey, getImageViewUrl, addImageUrl, addImageUrls };
