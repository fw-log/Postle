# SocialMind — AI Social Content Automation

A self-hosted AI content studio for automated social media management. Runs entirely on your desktop with a web panel frontend.

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js** v18+ → https://nodejs.org
- **OpenAI API Key** → https://platform.openai.com/api-keys

### 2. Install
```bash
cd socialmind
npm install
```

### 3. Configure Environment
```bash
cp .env.example .env
```
Open `.env` and fill in your keys:
```
OPENAI_API_KEY=sk-your-key-here
```

### 4. Run
```bash
npm start
# or for auto-restart on file changes:
npm run dev
```

Open **http://localhost:3000** in your browser.

---

## 📋 Features

### ⚡ Generation Studio
- Generate AI captions using **GPT-4o** tuned to your persona's voice
- Generate images with **GPT Image 1** matching persona visual style
- Live Instagram-style preview
- Caption variations (3 rewrites in one click)
- Save to calendar as draft or scheduled

### 🎭 Personas
- Full personality parameters: tone, style, vocabulary, emoji usage, post length
- Visual style settings: aesthetic, color palette, composition, negative prompts
- Per-platform settings (Instagram, Twitter/X, TikTok)
- Avatar support (URL or base64)

### 📅 Calendar
- Monthly calendar view of all scheduled/published posts
- Filter by persona or status
- Click any post to view details, publish immediately, or delete
- Color-coded by status (scheduled=cyan, published=green, failed=red)

### 📊 Metrics
- Dashboard with total impressions, engagement rate, revenue
- 30-day impression chart
- Per-platform breakdown
- Per-persona performance table
- Manual metric entry for published posts

### ⚡ Batch Generation
- Generate multiple posts at once from a topic list
- Auto-schedules with configurable intervals
- Generates images for each post

---

## 🔌 Platform Publishing Setup

### Instagram
1. Create a Facebook Developer App at https://developers.facebook.com
2. Add Instagram Graph API product
3. Get a long-lived access token
4. Find your Instagram Business Account ID
5. Add to `.env`:
```
INSTAGRAM_ACCESS_TOKEN=your_token
INSTAGRAM_BUSINESS_ACCOUNT_ID=your_account_id
```
> ⚠️ Images must be at a publicly accessible URL for Instagram. Consider hosting on a CDN or using ngrok to expose your local server temporarily.

### Twitter / X
1. Apply for API access at https://developer.twitter.com
2. Create a project and app
3. Generate access tokens with Read/Write permissions
4. Add to `.env`:
```
TWITTER_API_KEY=...
TWITTER_API_SECRET=...
TWITTER_ACCESS_TOKEN=...
TWITTER_ACCESS_SECRET=...
```
5. Install the twitter client: `npm install twitter-api-v2`

### TikTok
1. Register at https://developers.tiktok.com
2. Create an app with Content Posting API access
3. Complete OAuth flow to get access token
4. Add to `.env`: `TIKTOK_ACCESS_TOKEN=...`

---

## 📁 Data Storage

All data is stored as JSON files in the `./data` folder (configurable via `DATA_PATH` in `.env`):

```
data/
├── personas/          # Persona configurations
├── posts/             # Scheduled/published posts
├── metrics/           # Metrics snapshots
└── generated_images/  # GPT Image 1 generated images
```

---

## 🤖 AI Configuration

**Text Generation:** GPT-4o with JSON mode
**Image Generation:** GPT Image 1 (1024×1024, 1024×1792, or 1792×1024)

Costs per post (approximate):
- Caption only: ~$0.01–0.03
- Caption + HD image: ~$0.05–0.08

---

## 🛠 Customization

### Add a new platform
1. Add publisher function in `backend/routes/publish.js`
2. Add platform checkbox in persona modal (`frontend/index.html`)
3. Add test endpoint in the test route

### Change AI model
In `backend/routes/generate.js`, change `model: 'gpt-4o'` to any OpenAI model.

### Persistent metrics from platform APIs
Implement metric-fetching jobs in `backend/services/scheduler.js` to pull real data from Instagram Insights, Twitter Analytics API, etc.

---

## 🔒 Security Notes

- This server is intended for **local desktop use only**
- Do not expose port 3000 to the internet without adding authentication
- API keys are stored in `.env` — keep this file private and never commit it
- For remote access, use a VPN or add Express middleware for auth

---

## 📦 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express |
| AI Text | OpenAI GPT-4o |
| AI Images | OpenAI GPT Image 1 |
| Scheduler | node-cron |
| Storage | JSON flat files |
| Frontend | Vanilla JS SPA |
| Fonts | Syne + DM Sans + DM Mono |
