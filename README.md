# GourmetGrid

> A modern, full-stack recipe and meal planning platform with AI-powered features, built for foodies and home cooks.

---

## Project Overview

GourmetGrid is a web application that helps users discover, create, and manage recipes, plan meals, and get AI-powered suggestions. It features a static frontend (HTML/CSS/JS) and a Node.js/Express backend with MongoDB for authentication, recipe storage, and meal planning. The platform supports user accounts, secure authentication (JWT), OTP-based signup, and integrates with generative AI for recipe and meal plan suggestions.

## Features

- User registration with email verification (OTP)
- Secure login/logout (JWT-based)
- Password reset via email OTP
- Create, view, and manage recipes (with image upload)
- Like and save recipes
- AI-powered recipe and meal plan suggestions (Gemini/GenAI integration)
- Personalized meal planning and saved plans
- Responsive, modern UI (Tailwind CSS)
- MongoDB for persistent storage

## Folder Structure

```
GourmetGrid/
	Assets/
		css/           # Stylesheets
		images/        # Static images
		js/            # Frontend JS (auth, recipes, etc.)
	Pages/
		*.html         # All static HTML pages (sign-in, create-account, plan, etc.)
server/
	index.js         # Express app entry point
	models/          # Mongoose models (User, Recipe, MealPlan)
	routes/          # Express route handlers (auth, recipes, genai, meal-plans)
	genai/           # AI integration helpers (Gemini, etc.)
	uploads/         # Uploaded recipe images
```

## Pages & Features

| Page                        | Features                                                                                 |
|-----------------------------|------------------------------------------------------------------------------------------|
| `sign-in.html`              | User login, email/password input, OTP verification if required                           |
| `create-account.html`       | User registration, email/password, OTP email verification, password strength validation  |
| `forgot-password.html`      | Request password reset, send OTP to email, reset password with OTP                      |
| `acct.html`                 | View/edit account details, change password, manage saved recipes and meal plans          |
| `home.html`                 | Main dashboard, featured recipes, quick links to plan meals or post recipes              |
| `plan.html`                 | Meal planning UI, enter preferences, generate AI meal plans, view/save/copy plans        |
| `post-recipe.html`          | Create new recipe, upload image, add ingredients/steps, save to your account             |
| `post-recipe-empty.html`    | Shown if user has no recipes yet, prompt to add first recipe                             |
| `recipe-view.html`          | View recipe details, markdown rendering, like/save/share, see author info                |
| `cook-mode-1/2/3.html`      | Step-by-step cooking modes, timers, progress tracking, hands-free navigation             |
| `land.html`                 | Landing page, app introduction, call-to-action for sign up or explore                    |

All pages use shared assets from `Assets/js/` for authentication, recipe management, and UI logic.


## Getting Started

### Prerequisites
- Node.js (v18+ recommended)
- MongoDB (local or Atlas)
- SMTP credentials (Mailtrap or similar for dev)

### Backend Setup
1. `cd server`
2. Copy `.env.example` to `.env` and fill in:
	 - `MONGO_URI` (e.g. `mongodb://localhost:27017/gourmetgrid`)
	 - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
	 - `JWT_SECRET` (for auth)
3. `npm install`
4. `npm run dev` (starts server on http://localhost:4000)

### Frontend Usage
- Open any HTML file in `GourmetGrid/Pages/` in your browser
- By default, frontend calls backend at `http://localhost:4000/api/`
- To change API base, set `window.AUTH_API_BASE` before loading `Assets/js/auth.js`

## Authentication & Security
- JWT-based authentication for all protected endpoints
- OTP email verification for signup and password reset
- Passwords stored as bcrypt hashes
- All user-specific data (recipes, meal plans) is scoped by user ID from JWT

## AI Integration
- Uses Google Gemini (GenAI) for recipe and meal plan suggestions
- See `server/genai/enhance.js` and related routes for details

## Contributing
Pull requests are welcome! Please open issues for bugs or feature requests.

---
© 2025 GourmetGrid. All rights reserved.
