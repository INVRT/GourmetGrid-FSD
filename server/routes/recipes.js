const express = require("express");
const router = express.Router();
const Recipe = require("../models/Recipe");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const { spawn } = require("child_process");

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: "./uploads/recipes/",
  filename: function (req, file, cb) {
    cb(null, "recipe-" + Date.now() + path.extname(file.originalname));
  },
});

const upload = multer({
  storage: storage,
  fileFilter: function (req, file, cb) {
    const filetypes = /jpeg|jpg|png|webp/;
    const extname = filetypes.test(
      path.extname(file.originalname).toLowerCase()
    );
    const mimetype = filetypes.test(file.mimetype);
    if (mimetype && extname) return cb(null, true);
    cb(new Error("Only images allowed!"));
  },
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
});

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer "))
    return res.status(401).json({ message: "Unauthorized" });
  const token = auth.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid token" });
  }
}

// GET /api/recipes - public list, newest first. Supports simple query filters:
// q - text search for title/description/ingredient name
// ingredients - comma-separated list of ingredient names (recipe must include all)
// isVeg - 'true' to restrict to vegetarian recipes
// maxCookTime - maximum cook time in minutes (best-effort; client may also filter)
// cleanup - one of 'One Pot'|'Medium'|'All In' (mapped to utensil counts)
router.get("/", async (req, res) => {
  try {
    // If user is logged in, get their ID
    let userId = null;
    const auth = req.headers.authorization;
    if (auth && auth.startsWith("Bearer ")) {
      try {
        const token = auth.slice(7);
        const payload = jwt.verify(token, JWT_SECRET);
        userId = payload.sub;
      } catch (e) {}
    }

    const { q, ingredients, isVeg, maxCookTime, cleanup } = req.query;

    const filter = {};

    if (isVeg && (isVeg === "true" || isVeg === "1")) {
      filter.isVeg = true;
    }

    // text search across title, description, and ingredient names (case-insensitive)
    if (q) {
      const re = new RegExp(q.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&"), "i");
      // If client requests title-only search, restrict to title field
      if (req.query.titleOnly === "true") {
        filter.title = re;
      } else {
        filter.$or = [
          { title: re },
          { description: re },
          { "ingredients.name": re },
        ];
      }
    }

    // require recipes to include all specified ingredients
    if (ingredients) {
      const parts = String(ingredients)
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length) {
        filter.$and = filter.$and || [];
        parts.forEach((ing) => {
          const re = new RegExp(
            ing.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            "i"
          );
          filter.$and.push({ ingredients: { $elemMatch: { name: re } } });
        });
      }
    }

    // cleanup mapping based on utensils array length
    if (cleanup) {
      if (cleanup === "One Pot") {
        filter.$expr = { $lte: [{ $size: "$utensils" }, 2] };
      } else if (cleanup === "Medium") {
        filter.$expr = {
          $and: [
            { $gte: [{ $size: "$utensils" }, 3] },
            { $lte: [{ $size: "$utensils" }, 5] },
          ],
        };
      } else if (cleanup === "All In") {
        filter.$expr = { $gt: [{ $size: "$utensils" }, 5] };
      }
    }

    const recipes = await Recipe.find(filter)
      .sort({ createdAt: -1 })
      .limit(200);
    // Normalize and include liked/saved state for current user
    const normalized = recipes.map((r) => ({
      ...r.toObject(),
      user: {
        name: r.user?.username || r.user?.name || "User",
        avatarURL: r.user?.avatarURL || "",
      },
      likes: r.likes || 0,
      liked: userId
        ? r.likedBy?.map((id) => id.toString()).includes(userId)
        : false,
      saved: false, // will be set client-side after fetching user's saved list
    }));
    res.json(normalized);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /api/recipes/suggestions?q=... - quick suggestions for titles and ingredient names
router.get("/suggestions", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q) return res.json([]);
    const re = new RegExp(q.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&"), "i");
    // allow client to request only title or only ingredient suggestions
    const type = String(req.query.type || "").toLowerCase();
    const orQuery = [];
    if (!type || type === "title") orQuery.push({ title: re });
    if (!type || type === "ingredient")
      orQuery.push({ "ingredients.name": re });
    if (!orQuery.length) return res.json([]);
    const matches = await Recipe.find({ $or: orQuery }).limit(200).lean();
    const titleSet = new Set();
    const ingSet = new Set();
    for (const r of matches) {
      if (r.title && re.test(r.title)) titleSet.add(r.title);
      if (Array.isArray(r.ingredients)) {
        for (const ing of r.ingredients) {
          const name = typeof ing === "string" ? ing : ing.name || "";
          if (name && re.test(name)) ingSet.add(name);
        }
      }
      if (titleSet.size + ingSet.size >= 40) break;
    }
    // return either titles or ingredients first depending on requested type
    if (type === "ingredient") return res.json(Array.from(ingSet).slice(0, 20));
    if (type === "title") return res.json(Array.from(titleSet).slice(0, 20));
    // default: mix titles then ingredients
    const out = Array.from(titleSet).slice(0, 20);
    const more = Array.from(ingSet).slice(0, Math.max(0, 20 - out.length));
    res.json(out.concat(more));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /api/recipes/ai-suggest - ask GenAI for recipe suggestions based on filters
router.post("/ai-suggest", async (req, res) => {
  try {
    const payload = req.body || {};
    // Build prompt according to the user's requested template
    const prompt = `Role : You are an expert recipe suggestion AI.
Task : generate five recipe titles based on the user's preferences provided below in a JSON object.

Return your answer in a single, clean JSON object with two keys: tailoredSuggestions and creativeSuggestions.

  tailoredSuggestions: This should be an array of 3 unique recipe titles that strictly match all the user's preferences.

  creativeSuggestions: This should be an array of 2 unique recipe titles that are closely related but relax one or two constraints to inspire the user. For example, you might suggest a different cuisine (e.g., Thai instead of Indian) or a different main protein.

Do not provide any explanations or text outside of the final JSON output.

Example of Expected JSON Output

{
  "tailoredSuggestions": [],
  "creativeSuggestions": []
}

User's Recipe Preferences:
`;

    // use the server helper to call configured GenAI (node helper or python fallback)
    const enhancer = require("../genai/enhance");
    const model = process.env.GENAI_MODEL || "gemini-2.0-flash-lite";
    const result = await enhancer.suggest(payload, prompt, { model });
    if (!result) return res.status(500).json({ message: "AI error" });

    // If helper returned an object with suggestions, forward it. Otherwise wrap text.
    if (typeof result === "object") {
      return res.json(result);
    }

    // fallback: return text blob

    res.json({ text: String(result) });
  } catch (err) {
    console.error("ai-suggest error:", err);
    res.status(500).json({ error: err.message || String(err) });
  }
});

// POST /api/recipes/from-suggestion - create a recipe from an AI suggestion
router.post("/from-suggestion", authMiddleware, async (req, res) => {
  try {
    const payload = req.body || {};

    // Send the provided payload to the enhancer and expect a JSON recipe back
    let enhancedResult = null;
    // Build a prompt describing the task for the enhancer
    const prompt = `You are a recipe enhancement assistant. Take the following JSON payload describing a suggested recipe and return a complete, clean JSON recipe object with keys: title, description, cookTime, cuisine, diet, servings, isVeg, utensils, ingredients (array of {quantity,name}), instructions (array of {text}), image. Input JSON:\n\n${JSON.stringify(
      payload,
      null,
      2
    )}`;
    try {
      const enhancer = require("../genai/enhance");
      if (!enhancer || typeof enhancer.enhance !== "function") {
        return res
          .status(500)
          .json({ message: "Enhancer helper not available" });
      }
      enhancedResult = await enhancer.enhance(payload, prompt, {
        model: process.env.GENAI_MODEL,
      });
      // log prompt and raw enhancer response for debugging
      try {
        console.log("[from-suggestion] prompt sent to enhancer:\n", prompt);
      } catch (e) {
        console.log("[from-suggestion] prompt (unable to stringify)");
      }
      try {
        console.log(
          "[from-suggestion] raw enhancer response:",
          JSON.stringify(enhancedResult, null, 2)
        );
      } catch (e) {
        console.log("[from-suggestion] raw enhancer response (unserializable)");
      }
    } catch (e) {
      console.error("enhancer.enhance call failed:", e);
      return res
        .status(500)
        .json({ message: "Enhancer call failed", error: String(e) });
    }

    if (!enhancedResult) {
      return res.status(500).json({ message: "Enhancer returned no result" });
    }

    // If enhancer returned a { text } fallback, try to parse it as JSON
    let finalObj = enhancedResult;
    if (
      typeof enhancedResult === "object" &&
      enhancedResult.text &&
      !enhancedResult.title
    ) {
      try {
        finalObj = JSON.parse(enhancedResult.text);
      } catch (e) {
        console.error("Failed to parse enhancer text as JSON:", e);
        return res
          .status(500)
          .json({ message: "Enhancer returned non-JSON text" });
      }
    } else if (typeof enhancedResult === "string") {
      try {
        finalObj = JSON.parse(enhancedResult);
      } catch (e) {
        console.error("Failed to parse enhancer string as JSON:", e);
        return res
          .status(500)
          .json({ message: "Enhancer returned non-JSON string" });
      }
    }

    // Log the parsed final object
    try {
      console.log(
        "[from-suggestion] parsed enhancer output:",
        JSON.stringify(finalObj, null, 2)
      );
    } catch (e) {
      console.log("[from-suggestion] parsed enhancer output (unserializable)");
    }

    // Normalize the final object into the recipe schema expected by the DB
    const normalized = {
      title: finalObj.title || payload.title || "Untitled Recipe",
      description:
        finalObj.description || finalObj.title || payload.description || "",
      image: finalObj.image || payload.image || "",
      ingredients: Array.isArray(finalObj.ingredients)
        ? finalObj.ingredients.map((ing) =>
            typeof ing === "string"
              ? { quantity: "", name: ing }
              : { quantity: ing.quantity || "", name: ing.name || "" }
          )
        : Array.isArray(payload.ingredients)
        ? payload.ingredients.map((ing) =>
            typeof ing === "string"
              ? { quantity: "", name: ing }
              : { quantity: ing.quantity || "", name: ing.name || "" }
          )
        : [],
      instructions: Array.isArray(finalObj.instructions)
        ? finalObj.instructions.map((ins) =>
            typeof ins === "string" ? { text: ins } : { text: ins.text || "" }
          )
        : Array.isArray(payload.instructions)
        ? payload.instructions.map((ins) =>
            typeof ins === "string" ? { text: ins } : { text: ins.text || "" }
          )
        : [],
      cookTime:
        finalObj.cookTime || payload.cookTime || payload.maxCookTime || 30,
      servings: finalObj.servings || payload.servings || "1",
      utensils: Array.isArray(finalObj.utensils)
        ? finalObj.utensils.map((u) =>
            typeof u === "string" ? u : u.name || ""
          )
        : Array.isArray(payload.utensils)
        ? payload.utensils
        : [],
      isVeg:
        finalObj.isVeg === true ||
        finalObj.isVeg === "true" ||
        payload.isVeg === true ||
        payload.isVeg === "true",
      cuisine: Array.isArray(finalObj.cuisine)
        ? finalObj.cuisine
        : Array.isArray(payload.cuisine)
        ? payload.cuisine
        : [],
      diet: Array.isArray(finalObj.diet)
        ? finalObj.diet
        : Array.isArray(payload.diet)
        ? payload.diet
        : [],
      user: {
        id: req.user.sub,
        username: req.user.username,
        avatarURL: req.user.avatarURL,
      },
    };

    // print the final enhanced recipe JSON for debugging BEFORE inserting
    try {
      console.log(
        "[from-suggestion] enhanced recipe payload:",
        JSON.stringify(normalized, null, 2)
      );
    } catch (e) {
      console.log("[from-suggestion] enhanced recipe payload (unserializable)");
    }

    const recipe = new Recipe(normalized);
    await recipe.save();
    res.json(recipe);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /api/recipes/mine - user's recipes
router.get("/mine", authMiddleware, async (req, res) => {
  try {
    const recipes = await Recipe.find({ "user.id": req.user.sub }).sort({
      createdAt: -1,
    });
    res.json(recipes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /api/recipes/:id - single recipe
// POST /api/recipes/:id/like - like/unlike a recipe
router.post("/:id/like", authMiddleware, async (req, res) => {
  try {
    const recipe = await Recipe.findById(req.params.id);
    if (!recipe) return res.status(404).json({ message: "Recipe not found" });
    const userId = req.user.sub;
    const { action } = req.body; // action: 'like' or 'unlike'
    if (action === "like") {
      if (!recipe.likedBy) recipe.likedBy = [];
      if (!recipe.likedBy.map((id) => id.toString()).includes(userId)) {
        recipe.likedBy.push(userId);
        recipe.likes = recipe.likedBy.length;
      }
    } else if (action === "unlike") {
      recipe.likedBy = (recipe.likedBy || []).filter(
        (id) => id.toString() !== userId
      );
      recipe.likes = recipe.likedBy.length;
    }
    await recipe.save();
    res.json({ likes: recipe.likes });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /api/recipes/:id/save - save/unsave a recipe for the user
const User = require("../models/User");
router.post("/:id/save", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.sub);
    if (!user) return res.status(404).json({ message: "User not found" });
    const recipeId = req.params.id;
    const { action } = req.body; // action: 'save' or 'unsave'
    if (action === "save") {
      if (!user.savedRecipes.includes(recipeId)) {
        user.savedRecipes.push(recipeId);
      }
    } else if (action === "unsave") {
      user.savedRecipes = user.savedRecipes.filter(
        (rid) => rid.toString() !== recipeId
      );
    }
    await user.save();
    res.json({ savedRecipes: user.savedRecipes });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});
// GET /api/recipes/saved - get user's saved recipes
router.get("/saved", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.sub).populate("savedRecipes");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user.savedRecipes || []);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});
router.get("/:id", async (req, res) => {
  try {
    const recipe = await Recipe.findById(req.params.id);
    if (!recipe) return res.status(404).json({ message: "Recipe not found" });
    res.json(recipe);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /api/recipes - create new recipe (requires auth)
router.post("/", authMiddleware, upload.single("image"), async (req, res) => {
  try {
    const {
      title,
      description,
      cookTime,
      servings,
      ingredients,
      instructions,
      utensils,
      isVeg,
    } = req.body;

    // Validate required fields
    if (!title || !description || !cookTime || !servings) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    // Validate ingredients array
    let parsedIngredients;
    try {
      parsedIngredients = JSON.parse(ingredients);
      if (!Array.isArray(parsedIngredients) || !parsedIngredients.length) {
        return res.status(400).json({ message: "Invalid ingredients format" });
      }
    } catch (e) {
      return res.status(400).json({ message: "Invalid ingredients format" });
    }

    // Validate instructions array
    let parsedInstructions;
    try {
      parsedInstructions = JSON.parse(instructions);
      if (!Array.isArray(parsedInstructions) || !parsedInstructions.length) {
        return res.status(400).json({ message: "Invalid instructions format" });
      }
    } catch (e) {
      return res.status(400).json({ message: "Invalid instructions format" });
    }

    // Parse utensils if provided
    let parsedUtensils = [];
    if (utensils) {
      try {
        parsedUtensils = JSON.parse(utensils);
        if (!Array.isArray(parsedUtensils)) {
          return res.status(400).json({ message: "Invalid utensils format" });
        }
      } catch (e) {
        return res.status(400).json({ message: "Invalid utensils format" });
      }
    }

    if (!req.file) {
      return res.status(400).json({ message: "Recipe image is required" });
    }

    // If enhancement requested, call helper to transform/enhance the draft
    async function runEnhancer(payload) {
      // prefer Node helper if present
      try {
        const nodeHelper = require(path.join(
          __dirname,
          "..",
          "genai",
          "enhance.js"
        ));
        if (nodeHelper && typeof nodeHelper.enhance === "function") {
          // call and enforce 25s timeout
          const p = nodeHelper.enhance(
            payload,
            req.body.enhancePrompt || null,
            { model: process.env.GENAI_MODEL }
          );
          return await Promise.race([
            p,
            new Promise((resolve) =>
              setTimeout(() => resolve({ error: "timeout" }), 25000)
            ),
          ]);
        }
      } catch (e) {
        // fall through to python option
      }

      // fallback to python script if node helper not available
      return new Promise((resolve) => {
        try {
          const py = process.env.PYTHON_PATH || "python";
          const script = path.join(__dirname, "..", "genai", "enhance.py");
          const child = spawn(py, [script], {
            env: Object.assign({}, process.env),
            stdio: ["pipe", "pipe", "pipe"],
          });
          let out = "";
          let err = "";
          child.stdout.on("data", (d) => (out += d.toString()));
          child.stderr.on("data", (d) => (err += d.toString()));
          child.on("close", (code) => {
            if (code !== 0) return resolve({ error: err || `exit ${code}` });
            try {
              const parsed = JSON.parse(out);
              return resolve(parsed);
            } catch (e) {
              return resolve({ text: out });
            }
          });
          // send payload
          child.stdin.write(JSON.stringify(payload));
          child.stdin.end();
          // safety: kill child after 25s
          setTimeout(() => {
            try {
              child.kill();
            } catch (e) {}
          }, 25000);
        } catch (e) {
          return resolve({ error: e.message });
        }
      });
    }

    // Build base recipe object, then apply enhancements if available
    const baseRecipeObj = {
      title,
      description,
      image: `/uploads/recipes/${req.file.filename}`,
      ingredients: parsedIngredients,
      instructions: parsedInstructions,
      cookTime,
      servings,
      utensils: parsedUtensils,
      isVeg: isVeg === "true",
      user: {
        id: req.user.sub,
        username: req.user.username,
        avatarURL: req.user.avatarURL,
      },
    };

    // If enhance flag present and truthy, call enhancer and merge results
    try {
      const enhanceFlag = req.body.enhance;
      if (
        enhanceFlag === "true" ||
        enhanceFlag === "1" ||
        enhanceFlag === "on"
      ) {
        const prompt = req.body.enhancePrompt || null;
        const payloadForEnhancer = Object.assign({}, baseRecipeObj, { prompt });
        const enhanced = await runEnhancer(payloadForEnhancer);
        if (!enhanced || enhanced.error) {
          console.warn(
            "Enhancer failed or returned error",
            enhanced && enhanced.error
          );
        } else {
          // Merge enhanced fields back into baseRecipeObj with validation
          if (enhanced.title) baseRecipeObj.title = enhanced.title;
          if (enhanced.description)
            baseRecipeObj.description = enhanced.description;
          if (
            Array.isArray(enhanced.ingredients) &&
            enhanced.ingredients.length
          ) {
            baseRecipeObj.ingredients = enhanced.ingredients.map((ing) => {
              if (typeof ing === "string") return { quantity: "", name: ing };
              return { quantity: ing.quantity || "", name: ing.name || "" };
            });
          }
          if (
            Array.isArray(enhanced.instructions) &&
            enhanced.instructions.length
          ) {
            baseRecipeObj.instructions = enhanced.instructions.map((ins) => {
              return { text: typeof ins === "string" ? ins : ins.text || "" };
            });
          }
          if (Array.isArray(enhanced.utensils) && enhanced.utensils.length) {
            baseRecipeObj.utensils = enhanced.utensils.map((u) =>
              typeof u === "string" ? u : u.name || ""
            );
          }
        }
      }
    } catch (e) {
      console.warn("Enhancer exception", e);
    }

    const recipe = new Recipe(baseRecipeObj);

    await recipe.save();
    res.json(recipe);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
