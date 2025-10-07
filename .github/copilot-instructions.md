# GourmetGrid — Copilot instructions

This repository contains a static frontend (in `GourmetGrid/Pages` and `GourmetGrid/Assets`) and a small Node/Express auth server in `server/` used for signup/login/password reset with OTP.

Key files to inspect:
- `GourmetGrid/Pages/` — frontend HTML pages (sign-in, create-account, forgot-password, recipe-view, etc.).
- `GourmetGrid/Assets/js/auth.js` — client-side helper used by pages to call auth REST endpoints.
- `server/` — Express app, Mongoose model, and auth routes under `server/routes/auth.js`.

What Copilot should know to be productive here:
- Frontend is static HTML/CSS/vanilla JS that calls REST endpoints under `/api/auth`.
- The server expects JSON payloads and returns JSON {message: ...}. Client code (auth.js) throws on non-OK responses.
- OTPs are 6-digit numeric codes stored temporarily on the User document (`otp`, `otpExpires`). OTPs expire after 10 minutes.
- Passwords are stored as bcrypt hashes (`passwordHash`). Use `bcryptjs` in server code.
- Email sending uses `nodemailer` with SMTP config from `.env` (see `server/.env.example`).

Conventions & patterns to follow:
- Keep frontend pages simple: use `authClient` exposed by `GourmetGrid/Assets/js/auth.js` to interact with auth routes instead of inlining fetch logic.
- Validate email with a robust library server-side (`validator`) and minimally client-side (HTML5 input types). Enforce password length (>=8) both sides.
- Routes provided: `/signup`, `/login`, `/forgot`, `/verify-otp`, `/reset`. Follow the existing request/response shape.
- Avoid adding server-side rendering—this project separates static frontend from the small API server.

Developer workflows:
- Start backend: cd server; npm install; copy `.env.example` -> `.env` and fill values; npm run dev
- Frontend: open `GourmetGrid/Pages/*.html` in the browser. To change the API base, set `window.AUTH_API_BASE` before loading `auth.js`.

Integration notes:
- MongoDB connection string in `.env` under `MONGO_URI`. Example local: `mongodb://localhost:27017/gourmetgrid`. For Atlas include username/password and `retryWrites` options.
- SMTP required for OTP emails. For development use Mailtrap or similar. If SMTP credentials are missing, nodemailer will try unauthenticated delivery which often fails.

Edge cases and constraints discovered in repo:
- No session/JWT currently returned on login; login endpoint only returns success. If you need persistent auth, add JWT issuing and store token client-side.
- No rate-limiting or brute-force protection on OTP endpoints — add in future for production.

When changing auth behavior, update `GourmetGrid/Assets/js/auth.js` and the HTML pages in `GourmetGrid/Pages/` to match the new contract.

If you need help wiring MongoDB Atlas or setting up Mailtrap credentials, ask and provide which provider you prefer.
