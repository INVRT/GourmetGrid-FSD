const mongoose = require("mongoose");

const MealPlanSchema = new mongoose.Schema(
  {
    userId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true 
    },
    preferences: { 
      type: String, 
      required: true 
    },
    content: { 
      type: String, 
      required: true 
    },
    title: {
      type: String,
      default: function() {
        return `Meal Plan - ${new Date().toLocaleDateString()}`;
      }
    }
  },
  { timestamps: true }
);

// Index for efficient querying by user
MealPlanSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("MealPlan", MealPlanSchema);