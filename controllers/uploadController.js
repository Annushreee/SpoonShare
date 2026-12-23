const { PutObjectCommand } = require("@aws-sdk/client-s3");
const crypto = require("crypto");

const s3 = require("../config/s3");
const { getImageViewUrl } = require("../utils/recipeImage");

// The file type decides the extension, not the name the user gave the file
const EXTENSIONS = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
};

// Upload image to AWS S3
const uploadImage = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload an image"
            });
        }

        const fileExtension = EXTENSIONS[req.file.mimetype];

        const fileName = `recipes/${crypto.randomUUID()}.${fileExtension}`;

        const command = new PutObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET,
            Key: fileName,
            Body: req.file.buffer,
            ContentType: req.file.mimetype
        });

        await s3.send(command);

        // Temporary link for viewing the image (valid for 1 hour).
        // To link the image to a recipe, send the key as image_key.
        const viewUrl = await getImageViewUrl(fileName);

        res.status(201).json({
            success: true,
            message: "Image uploaded successfully",
            image: {
                key: fileName,
                url: viewUrl
            }
        });

    } catch (error) {
        console.error("S3 upload error:", error);

        res.status(500).json({
            success: false,
            message: "Image upload failed"
        });
    }
};

module.exports = { uploadImage };