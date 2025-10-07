GourmetGrid - Auth Server

This small Express server provides authentication endpoints used by the static frontend in `GourmetGrid/Pages`.

Endpoints (base /api/auth):

- POST /signup { email, password } -> creates user, sends OTP to email
- POST /login { email, password } -> verifies credentials
- POST /forgot { email } -> sends OTP for password reset
- POST /verify-otp { email, otp, purpose } -> verifies OTP
- POST /reset { email, otp, password } -> resets password after OTP

Quick start

1. Copy `.env.example` to `.env` and fill Mongo and SMTP settings.
2. Install dependencies: npm install
3. Run server: npm run dev (requires nodemon) or npm start

MongoDB connection

- Use a local MongoDB or MongoDB Atlas. Set `MONGO_URI` in `.env`.
- Example local: mongodb://localhost:27017/gourmetgrid
- Example Atlas: mongodb+srv://<user>:<pass>@cluster0.abcd.mongodb.net/gourmetgrid?retryWrites=true&w=majority

Notes

- Passwords are hashed using bcrypt.
- Emails are sent with nodemailer using the SMTP config.
- For production, add HTTPS, JWT sessions, rate-limiting, and stronger validation.

Recipe enhancement (GenAI)

- The server supports an optional recipe enhancement step that calls Gemini/GenAI when the client includes the `enhance` flag on recipe creation.
- Set your API key in the `.env` file as `GEMINI_API_KEY` (see `.env.example`).
- The Node helper lives at `server/genai/enhance.js` and uses the `@google/genai` SDK. A Python fallback is available at `server/genai/enhance.py`.
- To test locally: start the server (`npm run dev`) and post a recipe from the client with the "Enhance before posting" toggle enabled. Ensure `GEMINI_API_KEY` is set in the environment where the server runs.
