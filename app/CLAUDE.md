# CLAUDE.md — SocialMind Project Context

## Project Overview

**SocialMind** is an open-source, self-hosted AI social media content automation system. No login, no billing, no multi-user. Single admin runs `npm start`, accesses at `http://localhost:3000`.

Features: AI content generation (text + images), post scheduling, calendar management, social platform publishing, and metrics tracking — controlled through a dark-themed web panel.

---

## Tech Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Runtime | Node.js v18+ | Required minimum |
| Backend | Express 4.x | REST API + static file serving |
| AI Text | OpenAI GPT-4o | JSON mode, `response_format: {type:'json_object'}` |
| AI Images | OpenAI GPT Image 1 | Downloads + saves locally to `data/generated_images/` |
| Scheduler | node-cron | Runs every 60s, auto-publishes due posts |
| Storage | SQLite (api_keys) + JSON flat files | `data/personas/`, `data/posts/`, `data/generated_images/` |
| Frontend | Vanilla JS SPA | Single `frontend/index.html`, no build step |
| Fonts | Syne (display) + DM Sans (body) + DM Mono (mono) | Loaded from Google Fonts |
| HTTP client | axios | Used for image download + platform API calls |

---

## Directory Structure

```
app/
├── server.js                        # Entry point — Express app, cron scheduler
├── package.json
├── .env                             # Secret keys (never commit)
├── .env.example                     # Template for .env
├── backend/
│   ├── db/
│   │   └── index.js                 # SQLite DB for api_keys
│   ├── routes/
│   │   ├── keys.js                  # CRUD for encrypted API keys
│   │   ├── personas.js              # CRUD for AI persona configs
│   │   ├── posts.js                 # CRUD for scheduled/published posts
│   │   ├── generate.js              # OpenAI text + image generation
│   │   ├── metrics.js               # Dashboard aggregation + metric updates
│   │   └── publish.js               # Platform publishing + connection tests
│   └── services/
│       ├── encryption.js            # AES-256-GCM encrypt/decrypt
│       ├── userKeys.js              # API key retrieval from DB
│       └── scheduler.js             # Auto-publish logic called by cron
├── frontend/
│   └── index.html                   # Entire SPA — HTML + CSS + JS in one file
└── data/                            # Auto-created on first run, gitignored
    ├── personas/                    # {uuid}.json per persona
    ├── posts/                       # {uuid}.json per post
    ├── generated_images/            # GPT Image 1 PNGs, served at /generated/*
    └── postle.db                    # SQLite DB for API keys
```

---

## Environment Variables

```
PORT=3000                            # Default 3000
DATA_PATH=./data                     # Where JSON + images are stored

# Required — encrypts stored API keys in the database
# Generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
ENCRYPTION_KEY=64-hex-characters-here
```

---

## API Routes

No authentication required on any route.

### Keys
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/keys` | List saved services (no values) |
| POST | `/api/keys/:service` | Save/update encrypted API key |
| DELETE | `/api/keys/:service` | Delete API key |

### Personas
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/personas` | List all personas |
| GET | `/api/personas/:id` | Get single persona |
| POST | `/api/personas` | Create persona |
| PUT | `/api/personas/:id` | Update persona |
| DELETE | `/api/personas/:id` | Delete persona |

### Posts
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/posts` | List posts (query: `personaId`, `status`, `from`, `to`) |
| POST | `/api/posts` | Create/schedule post |
| PUT | `/api/posts/:id` | Update post |
| DELETE | `/api/posts/:id` | Delete post |

### Generate
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/generate/content` | GPT-4o caption + hashtags + imagePrompt |
| POST | `/api/generate/image` | GPT Image 1 — saves to `data/generated_images/` |
| POST | `/api/generate/batch` | Bulk generate posts |
| POST | `/api/generate/variations` | 3 caption rewrites |

### Metrics
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/metrics/dashboard` | Aggregate stats |
| PUT | `/api/metrics/:postId` | Update engagement metrics |

### Publish
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/publish/:postId` | Publish post to its platform |
| POST | `/api/publish/test/:platform` | Test if credentials are configured |

### Static
- `/generated/:filename` — Serves images from `data/generated_images/`
- `/*` — Serves `frontend/index.html` (SPA fallback)

---

## Frontend Architecture

Single file: `frontend/index.html`. No framework, no build step.

### Pages (sections)
- `#page-studio` — Generation Studio (default/landing page)
- `#page-personas` — Persona grid + create/edit modal
- `#page-calendar` — Monthly calendar with post markers
- `#page-metrics` — Dashboard stats, charts, persona table
- `#page-settings` — Admin Panel (API keys + platform connections)

### Key JS globals
```js
personas[]          // Cached array of all persona objects
posts[]             // Cached array of all post objects
calYear, calMonth   // Current calendar view state
editingPersonaId    // null = create, string = edit mode
generatedImageUrl   // Local URL of last GPT Image 1 image
currentGenData      // Last generation result {caption, hashtags, imagePrompt}
```

### Key JS functions
```js
navigate(page)              // Switch active page + trigger data load
api(method, path, body)     // Fetch wrapper → throws on error
toast(msg, type)            // Show toast notification (info|success|error)
showLanding()               // Show marketing landing page
openApp()                   // Hide landing, show app, run init()
generateContent()           // Main generation flow: caption → image → preview
savePost()                  // Save current studio result to calendar
```

---

## Development Notes

- **No build step** — edit files and refresh browser.
- **Restart required** for backend changes (`server.js` or `backend/` files).
- **No restart** for frontend changes — just refresh.
- Run `npm run dev` for auto-restart with nodemon.
- All API errors: `{ error: "message" }` with appropriate HTTP status.
- The `ENCRYPTION_KEY` env var is required for API key storage. Generate with:
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

---

## Platform Publishing Status

| Platform | Status | Notes |
|----------|--------|-------|
| Instagram | ✅ Implemented | Requires public image URL |
| Twitter/X | ⚠️ Stub | Needs `twitter-api-v2` package |
| TikTok | ⚠️ Stub | Needs video content + API impl |
| LinkedIn | ✅ Implemented | Requires Person URN |

---

## Common Tasks

### Add a new social platform
1. Add publisher function in `backend/routes/publish.js`
2. Add to the `switch` in `POST /:postId` handler
3. Add to `checks` object in `POST /test/:platform`
4. Add platform option to `<select>` in studio and persona modal in `frontend/index.html`
5. Add credential key to Admin Panel API Keys section in `frontend/index.html`

### Add a new persona personality parameter
1. Add field to schema in `backend/routes/personas.js` (POST + PUT handlers)
2. Add UI control in `frontend/index.html` persona modal
3. Add field to `savePersona()` and `editPersona()` JS functions
4. Reference it in `buildSystemPrompt()` in `backend/routes/generate.js`

### Add a new frontend page
1. Add `<section id="page-{name}" class="page">` in main area
2. Add `.nav-item` button in sidebar with `onclick="navigate('{name}')"`
3. Add case in `navigate()` for data loading if needed
