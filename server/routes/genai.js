const express = require("express");
const router = express.Router();

// POST /api/genai/instruct
// Accepts a compact recipe payload and a prompt (optional). Uses the server genai helper to run the 'instruct' flow.
router.post("/instruct", async (req, res) => {
  try {
    const payload = req.body || {};
    const prompt = payload.prompt || req.body.prompt || null;
    // Log incoming payload and prompt for debugging in server terminal
    try {
      console.log(
        "[server][genai/instruct] received payload:",
        JSON.stringify(payload)
      );
    } catch (e) {
      console.log("[server][genai/instruct] received payload (unserializable)");
    }
    console.log("[server][genai/instruct] prompt:", String(prompt));
    const enhancer = require("../genai/enhance");
    if (!enhancer || typeof enhancer.instruct !== "function") {
      return res
        .status(500)
        .json({ message: "GenAI instruct helper not available" });
    }

    // call helper
    const model = process.env.GENAI_MODEL || "gemini-2.5-flash-lite";
    const result = await enhancer.instruct(payload, prompt, { model });
    if (!result) return res.status(500).json({ message: "AI error" });

    // Log raw helper result
    try {
      console.log(
        "[server][genai/instruct] raw helper result:",
        JSON.stringify(result)
      );
    } catch (e) {
      console.log(
        "[server][genai/instruct] raw helper result (unserializable)"
      );
    }

    // If result is an object, forward it and log any detailedSteps
    if (typeof result === "object") {
      if (result.detailedSteps) {
        try {
          console.log(
            "[server][genai/instruct] detailedSteps:",
            JSON.stringify(result.detailedSteps)
          );
        } catch (e) {
          console.log(
            "[server][genai/instruct] detailedSteps (unserializable)"
          );
        }
      }
      return res.json(result);
    }

    // If result is string/text: try parse and log
    try {
      const parsed = JSON.parse(result);
      if (parsed.detailedSteps) {
        try {
          console.log(
            "[server][genai/instruct] detailedSteps (parsed):",
            JSON.stringify(parsed.detailedSteps)
          );
        } catch (e) {
          console.log(
            "[server][genai/instruct] detailedSteps (parsed, unserializable)"
          );
        }
      }
      return res.json(parsed);
    } catch (e) {
      console.log("[server][genai/instruct] helper returned non-JSON text");
      return res.json({ text: String(result) });
    }
  } catch (err) {
    console.error("genai/instruct error:", err);
    res.status(500).json({ error: err.message || String(err) });
  }
});

// Authentication middleware (same as auth.js)
const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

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

// POST /api/genai/plan
// Accepts meal planning preferences and generates a meal plan using the plan function
router.post("/plan", authMiddleware, async (req, res) => {
  try {
    const { preferences, prompt } = req.body || {};
    
    if (!preferences || !preferences.trim()) {
      return res.status(400).json({ error: "Preferences are required" });
    }
    
    // Log incoming data for debugging
    console.log("[server][genai/plan] received preferences:", preferences);
    console.log("[server][genai/plan] prompt:", String(prompt || ""));
    
    const enhancer = require("../genai/enhance");
    if (!enhancer || typeof enhancer.plan !== "function") {
      return res
        .status(500)
        .json({ message: "GenAI plan helper not available" });
    }

    // Call the plan helper function with a default prompt
    const model = process.env.GENAI_MODEL || "gemini-2.5-flash-lite";
    const defaultPrompt = prompt || `Role : You are an expert meal planning AI assistant.

Your primary task is to generate a personalized daily meal plan and a consolidated grocery list based on the user's preferences. it should contain the meal plan and the grocery list.

Important Rules:

Strictly adhere to all user preferences, especially dietaryRestrictions, cuisinePreference, and dislikes.

Ensure variety in the meals throughout the plan. Avoid repeating the exact same meal.

The grocery quantities must be calculated based on the numberOfPeople and the total number of days specified.

  

user preference :

${preferences}`;
    
    // Log the payload being sent to Gemini API
    const payload = { preferences };
    try {
      console.log(
        "[server][genai/plan] payload sent to Gemini API:",
        JSON.stringify(payload, null, 2)
      );
      console.log(
        "[server][genai/plan] full prompt sent to Gemini API:",
        defaultPrompt
      );
    } catch (e) {
      console.log(
        "[server][genai/plan] payload sent to Gemini API (unserializable)"
      );
    }
    
    const result = await enhancer.plan(payload, defaultPrompt, { model });
    
    if (!result) {
      return res.status(500).json({ message: "AI error" });
    }

    // Log raw helper result
    try {
      console.log(
        "[server][genai/plan] raw helper result:",
        JSON.stringify(result)
      );
    } catch (e) {
      console.log(
        "[server][genai/plan] raw helper result (unserializable)"
      );
    }

    // Return the result
    res.json(result);
    
  } catch (err) {
    console.error("genai/plan error:", err);
    res.status(500).json({ error: err.message || String(err) });
  }
});

module.exports = router;
