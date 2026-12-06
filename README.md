# Jerma Cam Clips

A small website where people mark the parts of YouTube videos where Jerma is on camera (with a crop box
for his webcam), and you review them. Approved clips go straight into `jerma_bad_apple.py` with `sync`.

- **Make clips** (`/`): paste any YouTube link, crop to the webcam, mark start and end (S / E keys or type),
  *Save as clip* (Enter). Save as many as you like from one video; they wait on the right until
  *Confirm & upload*.
- **Review** (`/review.html`): every clip as a cropped live preview (hover to play). Anyone can vote ✓ / ✗;
  signed in with the reviewer password you can Approve / Reject and download the approved ones.

Only the link, times and crop box are stored; previews play from YouTube itself.

## Put it online (Vercel, free)

1. Put this folder in a GitHub repository (on github.com: New repository → *uploading an existing file* → drag in
   everything in this folder).
2. On [vercel.com](https://vercel.com): **Add New → Project**, import that repository, leave the settings as they are, **Deploy**.
3. In the project: **Storage → Create Database → Upstash for Redis** (free plan) → connect it to this project.
   (This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`; `UPSTASH_REDIS_REST_URL` / `_TOKEN` work too.)
4. **Settings → Environment Variables**: add `ADMIN_KEY` = a password only you know (the reviewer password).
5. **Deployments → ⋯ → Redeploy** so it picks up the database and password.

Share the site's address. Vercel's free Hobby plan is for non-commercial use.

## Use the approved clips

```
.\venv\Scripts\python jerma_bad_apple.py sync https://YOUR-SITE.vercel.app --key YOUR_ADMIN_KEY --dir jerma40
.\venv\Scripts\python jerma_bad_apple.py run --dir jerma40 --run-name poses --match collect
```
`sync` adds the approved sections (and their videos) to `labels.json` and `videos.json`; running it again only adds new ones.

## Try it on your own computer first

```
npm install
set ADMIN_KEY=test        (PowerShell: $env:ADMIN_KEY = "test")
node dev.js
```
Open http://localhost:3000. Without a database it keeps clips in memory until you stop it.

## Limits built in

- 1 s to 4 h per clip, at most 40 clips per upload, 120 clips per person per hour.
- One vote per person per clip.
- Videos whose owner turned off embedding can't be previewed (the page says so).
