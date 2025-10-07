const express = require("express");
const router = express.Router();
const jwt = require('jsonwebtoken');
const MealPlan = require('../models/MealPlan');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

// Middleware to check authentication (same as auth.js)
const authMiddleware = (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  const token = auth.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
};

// GET /api/meal-plans - Get all saved meal plans for the user
router.get("/", authMiddleware, async (req, res) => {
  try {
    const userPlans = await MealPlan.find({ userId: req.user.sub })
      .sort({ createdAt: -1 })
      .select('preferences content title createdAt')
      .lean();
    
    // Transform the response to match frontend expectations
    const transformedPlans = userPlans.map(plan => ({
      id: plan._id,
      preferences: plan.preferences,
      content: plan.content,
      title: plan.title,
      createdAt: plan.createdAt
    }));
    
    res.json(transformedPlans);
  } catch (err) {
    console.error("Error fetching meal plans:", err);
    res.status(500).json({ error: err.message || String(err) });
  }
});

// POST /api/meal-plans - Save a new meal plan
router.post("/", authMiddleware, async (req, res) => {
  try {
    const { preferences, content, title } = req.body;
    
    if (!preferences || !content) {
      return res.status(400).json({ error: "Preferences and content are required" });
    }
    
    const newPlan = new MealPlan({
      userId: req.user.sub,
      preferences: preferences.trim(),
      content: content.trim(),
      title: title || `Meal Plan - ${new Date().toLocaleDateString()}`
    });
    
    const savedPlan = await newPlan.save();
    
    console.log(`[server][meal-plans] Saved new plan for user ${req.user.sub}`);
    
    // Transform response to match frontend expectations
    const response = {
      id: savedPlan._id,
      preferences: savedPlan.preferences,
      content: savedPlan.content,
      title: savedPlan.title,
      createdAt: savedPlan.createdAt
    };
    
    res.status(201).json(response);
  } catch (err) {
    console.error("Error saving meal plan:", err);
    res.status(500).json({ error: err.message || String(err) });
  }
});

// DELETE /api/meal-plans/:id - Delete a meal plan
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const planId = req.params.id;
    
    // Validate ObjectId format
    if (!planId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ error: "Invalid plan ID format" });
    }
    
    // Find and delete the plan (only if it belongs to the authenticated user)
    const deletedPlan = await MealPlan.findOneAndDelete({
      _id: planId,
      userId: req.user.sub
    });
    
    if (!deletedPlan) {
      return res.status(404).json({ error: "Meal plan not found" });
    }
    
    console.log(`[server][meal-plans] Deleted plan ${planId} for user ${req.user.sub}`);
    
    res.json({ message: "Meal plan deleted successfully" });
  } catch (err) {
    console.error("Error deleting meal plan:", err);
    res.status(500).json({ error: err.message || String(err) });
  }
});

module.exports = router;