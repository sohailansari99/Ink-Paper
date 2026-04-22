require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

const mongoURI = process.env.MONGO_URI || "mongodb://localhost:27017/stationery_db";

const createAdmin = async () => {
    try {
        await mongoose.connect(mongoURI);
        const email = "admin@inkandpaper.com";
        const existingAdmin = await User.findOne({ email });

        if (existingAdmin) {
            console.log("Admin account already exists! Login with admin@inkandpaper.com");
            process.exit(0);
        }

        const hashedPassword = await bcrypt.hash("admin123", 10);
        const adminUser = new User({
            name: "Super Admin",
            email: email,
            password: hashedPassword,
            role: "admin"
        });

        await adminUser.save();
        console.log("SUCCESS! Admin account created.");
        console.log("Email: admin@inkandpaper.com");
        console.log("Password: admin123");
        process.exit(0);

    } catch(err) {
        console.error(err);
        process.exit(1);
    }
}
createAdmin();
