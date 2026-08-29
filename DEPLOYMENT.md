# Deploying Splitly

Three pieces go live separately: the database, the API, and the frontend. Do them in that order, because each needs a URL from the one before it.

Everything below has a free tier.

## Free platform options

| Piece | Pick this | Alternatives | Free tier catch |
| --- | --- | --- | --- |
| Database | MongoDB Atlas M0 | Neon (Postgres, needs a rewrite) | 512 MB, shared CPU, never expires |
| API | Render | Railway, Fly.io, Koyeb | Sleeps after 15 min idle, ~30s cold start |
| Frontend | Vercel | Netlify, Cloudflare Pages, GitHub Pages | 100 GB bandwidth a month |

Render plus Atlas plus Vercel is the path of least resistance and costs nothing.

---

## 1. Database: MongoDB Atlas

1. Sign up at mongodb.com/cloud/atlas.
2. Build a database, choose **M0 Free**, pick a region near you (Mumbai if you're in India).
3. Under **Database Access**, add a user. Generate a strong password and keep it somewhere safe. Use only letters and numbers to avoid URL-encoding problems.
4. Under **Network Access**, add IP `0.0.0.0/0`. Render assigns dynamic IPs so you can't allowlist one. This is the standard tradeoff for free-tier hosting; the database is still protected by credentials.
5. Click **Connect → Drivers** and copy the connection string. It looks like:

   ```
   mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```

6. Insert your password, and add the database name before the `?`:

   ```
   mongodb+srv://splitly:YOURPASSWORD@cluster0.xxxxx.mongodb.net/splitly?retryWrites=true&w=majority
   ```

That string is your `MONGO_URI`. It contains a password, so it goes in environment variables only. Never in code, never in Git.

---

## 2. Push to GitHub

```bash
cd splitly
git init
git add .
git commit -m "Splitly: React and Node expense splitter"
git branch -M main
git remote add origin https://github.com/YOURNAME/splitly.git
git push -u origin main
```

Confirm no `.env` file made it in:

```bash
git ls-files | grep env
```

You should see only `.env.example` files. If a real `.env` slipped through, remove it with `git rm --cached backend/.env`, commit, and rotate every secret it contained.

---

## 3. API: Render

1. Sign up at render.com with GitHub.
2. **New → Web Service**, pick your repo.
3. Settings:
   - Root directory: `backend`
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
   - Instance type: Free
4. Add environment variables under **Environment**:

   | Key | Value |
   | --- | --- |
   | `MONGO_URI` | your Atlas string |
   | `JWT_SECRET` | run `openssl rand -base64 32` and paste the output |
   | `JWT_EXPIRES` | `7d` |
   | `CLIENT_URL` | leave blank for now, fill in step 5 |
   | `RAZORPAY_KEY_ID` | your `rzp_test_` key |
   | `RAZORPAY_KEY_SECRET` | your test secret |

5. Deploy. You get a URL like `https://splitly-api.onrender.com`. Check it works:

   ```
   https://splitly-api.onrender.com/api/health
   ```

   A JSON response with `ok: true` means the API is up and the database connected.

---

## 4. Frontend: Vercel

1. Sign up at vercel.com with GitHub, import the repo.
2. Settings:
   - Root directory: `frontend`
   - Framework preset: Vite (detected automatically)
   - Build command: `npm run build`
   - Output directory: `dist`
3. Add an environment variable:

   | Key | Value |
   | --- | --- |
   | `VITE_API_URL` | `https://splitly-api.onrender.com/api` |

4. Deploy. You get a URL like `https://splitly.vercel.app`.

Vite bakes `VITE_` variables into the bundle at build time, so changing this variable later means redeploying, not just restarting.

---

## 5. Connect them

Go back to Render, set `CLIENT_URL` to your Vercel URL, and save. The service restarts. Without this, every request fails CORS and the browser console fills with errors.

For multiple origins, comma-separate them:

```
CLIENT_URL=https://splitly.vercel.app,https://splitly-git-main-you.vercel.app
```

---

## 6. Seed demo data

A reviewer opening an empty app sees nothing. Give it data.

From your machine, with `backend/.env` pointed at the **production** `MONGO_URI`:

```bash
cd backend
npm run seed
```

This wipes and repopulates users, groups, and expenses. Only run it against a database you're willing to erase.

After seeding, change the demo passwords or accept that anyone can sign in as your admin. For a portfolio demo that's usually fine; just don't put anything real in there.

---

## 7. Razorpay test keys

1. Sign up at razorpay.com and stay in **Test Mode**.
2. Settings → API Keys → Generate Test Key.
3. The key id (`rzp_test_...`) and secret both go into Render's environment variables. The key id also reaches the browser, which is fine and by design. The secret must never leave the server.

Test values: UPI `success@razorpay` and `failure@razorpay`, card `4111 1111 1111 1111` with any future expiry and any CVV.

---

## The cold start problem

Render's free tier sleeps after 15 minutes of inactivity. The first request afterwards takes around 30 seconds while the container wakes.

If a recruiter opens your link and sees a blank screen for half a minute, they close the tab. Options:

- Add a loading state that says the server is waking up. Simplest and honest.
- Ping `/api/health` every 10 minutes from cron-job.org, which is free. This keeps it warm but does burn your monthly hours.
- Move the API to Fly.io, which suspends rather than sleeps and wakes in a few seconds.

Put a line in your README about it either way.

---

## Checklist before you share the link

- [ ] `/api/health` returns ok
- [ ] Sign up, create a group, add an expense, settle up, all work end to end
- [ ] Signing in as a non-admin does not show the Admin nav link
- [ ] Calling `/api/users/stats` with a user token returns 403, not data
- [ ] All five themes render correctly and survive a refresh
- [ ] No `.env` in the repo, no keys in the frontend bundle
- [ ] README says payments are test mode only

That fourth item is the one worth checking by hand. Grab your token from localStorage, curl the admin endpoint, and confirm it refuses. That's the difference between role-based access and the appearance of it.
