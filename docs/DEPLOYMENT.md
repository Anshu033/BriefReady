# Deployment

Nothing has been deployed yet. These are the steps.

## 1. MongoDB Atlas
Create a free cluster and a database user. Under Network Access allow your API host (Render's free tier has changing outbound IPs, so `0.0.0.0/0` with a strong password is the usual hackathon choice). Copy the connection string and add the database name `/briefready`.

## 2. API on Render
New > Blueprint, pick the repository (`render.yaml` is read automatically). Set `MONGODB_URI`, `CLIENT_ORIGIN` (your Vercel URL, no trailing slash) and optionally `GEMINI_API_KEY`. Check `https://<api>/api/health`.

## 3. Frontend on Vercel
Import the repository, set **Root Directory** to `client`, and add `VITE_API_URL=https://<api>/api`. Deploy, then make sure `CLIENT_ORIGIN` on Render matches the final URL.

## Docker (single machine)
```bash
cp .env.example .env    # set JWT_SECRET, optionally GEMINI_API_KEY
docker compose up --build
```
Open http://localhost:8080. This serves plain HTTP; put TLS in front before exposing it.
