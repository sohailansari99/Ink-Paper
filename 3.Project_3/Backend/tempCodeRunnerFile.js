const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
console.log("ENV CHECK:", process.env.MONGO_URI);

const connectDB = require("./config/db");

const app = express();
const authMiddleware = require("./middleware/authMiddleware");

// Connect DB
connectDB();

// Middleware
app.use(cors());
app.use(express.json());

// Routes