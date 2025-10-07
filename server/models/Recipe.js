const mongoose = require("mongoose");

const RecipeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    user: {
      id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      username: String,
      avatarURL: String,
    },
    ingredients: [
      {
        quantity: { type: String, required: true },
        name: { type: String, required: true },
      },
    ],
    instructions: [
      {
        text: { type: String, required: true },
      },
    ],
    cookTime: { type: String, required: true },
    servings: { type: String, required: true },
    utensils: [String],
    isVeg: { type: Boolean, default: false },
    likes: { type: Number, default: 0 },
    likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Recipe", RecipeSchema);
