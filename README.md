GourmetGrid - Local Development Notes

This workspace contains a static frontend in `GourmetGrid/Pages` and a small Express auth server in `server/`.

To run the auth server:
1. cd server
2. copy .env.example to .env and fill values (MONGO_URI, SMTP_*). For quick local testing, run a local MongoDB and use a testing SMTP like Mailtrap.
3. npm install
4. npm run dev

Frontend pages call the auth endpoints at http://localhost:4000/api/auth by default. You can change the base by setting `window.AUTH_API_BASE` before loading `Assets/js/auth.js`.
