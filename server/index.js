require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const authRoutes = require("./routes/auth");
app.use("/api/auth", authRoutes);
const recipesRoutes = require("./routes/recipes");
app.use("/api/recipes", recipesRoutes);
const genaiRoutes = require("./routes/genai");
app.use("/api/genai", genaiRoutes);
const mealPlansRoutes = require("./routes/meal-plans");
app.use("/api/meal-plans", mealPlansRoutes);
app.use("/uploads", express.static("uploads"));

const MONGO = process.env.MONGO_URI || "mongodb://localhost:27017/gourmetgrid";
mongoose
  .connect(MONGO, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB connection error", err));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log("Server listening on", PORT));
