const mongoose = require("mongoose");
const path = require("path");
const Product = require("../models/Product");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const standardMessage = "\n\nWe offer books from multiple publishers for the same title. For more options, please visit our store. We always provide the latest available publication. If the product image does not show the current year, do not worry — the latest version will be delivered.";

const updateDescriptions = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI || "mongodb://localhost:27017/stationery");
        console.log("Connected to MongoDB...");

        const products = await Product.find({});
        console.log(`Found ${products.length} products to update.`);

        let updatedCount = 0;
        for (let product of products) {
            // Check if message is already there to avoid double-appending
            if (!product.description.includes("We offer books from multiple publishers")) {
                product.description = (product.description || "").trim() + standardMessage;
                await product.save();
                updatedCount++;
            }
        }

        console.log(`Successfully updated ${updatedCount} products.`);
        process.exit(0);
    } catch (error) {
        console.error("Error updating products:", error);
        process.exit(1);
    }
};

updateDescriptions();
