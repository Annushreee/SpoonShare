const { PutObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const crypto = require("crypto");

const s3 = require("../config/s3");

// Upload image to AWS S3
const uploadImage = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload an image"
            });
        }

        const fileExtension = req.file.originalname.split(".").pop().toLowerCase();

        const fileName = `recipes/${crypto.randomUUID()}.${fileExtension}`;

        const command = new PutObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET,
            Key: fileName,
            Body: req.file.buffer,
            ContentType: req.file.mimetype
        });

        await s3.send(command);

        // Generate temporary signed URL (valid for 1 hour)
        const signedUrl = await getSignedUrl(
            s3,
            command,
            { expiresIn: 3600 }
        );

        res.status(201).json({
            success: true,
            message: "Image uploaded successfully",
            image: {
                key: fileName,
                url: signedUrl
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