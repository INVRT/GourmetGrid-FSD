// recipes.js - client helpers for listing and creating recipes
(function () {
  const API_BASE = window.AUTH_API_BASE || "http://localhost:4000";

  async function fetchRecipes() {
    const res = await fetch(API_BASE + "/api/recipes");
    if (!res.ok) throw new Error("Failed to fetch recipes");
    return res.json();
  }

  async function createRecipe(payload) {
    const token = localStorage.getItem("gg_token");
    if (!token) throw new Error("Unauthorized");
    const res = await fetch(API_BASE + "/api/recipes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.message || "Failed to create");
    return data;
  }

  async function fetchMyRecipes() {
    const token = localStorage.getItem("gg_token");
    if (!token) return [];
    const res = await fetch(API_BASE + "/api/recipes/mine", {
      headers: { Authorization: "Bearer " + token },
    });
    if (!res.ok) return [];
    return res.json();
  }

  async function likeRecipe(recipeId, action = "like") {
    const token = localStorage.getItem("gg_token");
    if (!token) throw new Error("Unauthorized");
    const res = await fetch(API_BASE + `/api/recipes/${recipeId}/like`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.message || "Failed to like");
    return data.likes;
  }

  async function saveRecipe(recipeId, action = "save") {
    const token = localStorage.getItem("gg_token");
    if (!token) throw new Error("Unauthorized");
    const res = await fetch(API_BASE + `/api/recipes/${recipeId}/save`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.message || "Failed to save");
    return data.savedRecipes;
  }

  async function fetchSavedRecipes() {
    const token = localStorage.getItem("gg_token");
    if (!token) return [];
    const res = await fetch(API_BASE + "/api/recipes/saved", {
      headers: { Authorization: "Bearer " + token },
    });
    if (!res.ok) return [];
    return res.json();
  }

  window.recipesClient = {
    fetchRecipes,
    createRecipe,
    fetchMyRecipes,
    likeRecipe,
    saveRecipe,
    fetchSavedRecipes,
  };
})();
