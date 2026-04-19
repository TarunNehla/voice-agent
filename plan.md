# Implementation Plan: Analysis Pipeline v2 — Server-Side + DB + S3 + Auth + UI

## Context

The analysis pipeline (Python `analysis/` module) works but runs as a separate process with its own Python environment, triggered via subprocess. We're restructuring:

1. **Move analysis into the Bun/Hono server** as TypeScript — eliminates the separate Python process, subprocess spawning, and the extra `uv sync` step
2. **AWS S3** for audio file storage — replace local filesystem
3. **Neon (serverless PostgreSQL) + Drizzle ORM** — replace JSON file storage
4. **Better Auth** — Google OAuth + email/password sign-in/sign-up, per-user data scoping
5. **Background jobs with polling** — POST returns immediately, client polls for status
6. **Frontend UI** — auth pages, session list page, session detail page

The analysis pipeline logic (3-layer communication framework, no scores, actionable items only) stays the same. We're changing where it runs and how data is stored.

---

## Architecture

```
Agent (Python)                     Server (Bun/Hono)                    Frontend (React)
─────────────                      ─────────────────                    ────────────────
                                   Better Auth:                         
                                     /api/auth/* ◄──────────────────── Sign in / Sign up
                                     (Google OAuth + email/password)     (Google + email)
                                     Sessions, accounts in Neon DB      
                                                                        
Session ends                       All routes below require auth:       
  │                                                                     
  ├─ POST /analysis/:id/run ──►   Create job row (pending)             
                                     │                                  
                                   Background pipeline:                 
                                     1. Upload audio.ogg → S3           
                                     2. Gemini: audio → transcript      
                                     3. Code: transcript → metrics      
                                     4. Gemini: transcript+metrics →    
                                        actionable items                
                                     5. Gemini: rewrites                
                                     6. Cartesia: TTS → WAV → S3       
                                     7. Save results → Neon DB          
                                     │                                  
                                   GET /analysis/:id/status ◄────────── Poll for status
                                   GET /analysis/:id ◄─────────────────  Fetch results
                                     (includes presigned S3 URLs)       
                                     (filtered by user_id)              
```

---

## Files to Create

### Auth (`apps/server/src/lib/`)

| File | Purpose |
|------|---------|
| `auth.ts` | Better Auth server config: Drizzle adapter, Google OAuth, email/password, session settings |
| `auth-middleware.ts` | Hono middleware that validates session and populates `c.get("user")` / `c.get("session")` |

### Auth — Frontend (`apps/web/src/`)

| File | Purpose |
|------|---------|
| `lib/auth-client.ts` | Better Auth React client: `createAuthClient()`, exports `useSession`, `signIn`, `signUp`, `signOut` |
| `components/SignIn.tsx` | Sign-in page: email/password form + Google OAuth button |
| `components/SignUp.tsx` | Sign-up page: name + email/password form + Google OAuth button |

### Database (`apps/server/src/db/`)

| File | Purpose |
|------|---------|
| `schema.ts` | Drizzle table definitions: `sessions`, `analysis_jobs`, `analysis_results` |
| `index.ts` | Drizzle client init with `@neondatabase/serverless` driver |

### Shared libraries (`apps/server/src/lib/`)

| File | Purpose |
|------|---------|
| `s3.ts` | `uploadToS3()`, `getPresignedUrl()`, `downloadFromS3()` |
| `gemini.ts` | Gemini client singleton, model constant |
| `cartesia.ts` | Cartesia TTS client singleton |

### Analysis pipeline (`apps/server/src/analysis/`)

| File | Purpose |
|------|---------|
| `types.ts` | TypeScript interfaces (port of `analysis/models.py`) |
| `prompts.ts` | `loadPrompt(filename, vars)` — reads and interpolates prompt templates |
| `prompts/extraction.md` | Moved from `agent/prompts/` (content unchanged) |
| `prompts/analysis.md` | Moved from `agent/prompts/` (content unchanged) |
| `prompts/improvement.md` | Moved from `agent/prompts/` (content unchanged) |
| `extraction.ts` | Step 1: audio → transcript via `@google/genai` |
| `metrics.ts` | Step 1.5: deterministic filler/WPM/pause computation (port of `analysis/metrics.py`) |
| `analysis.ts` | Step 2: transcript + metrics → actionable items via Gemini |
| `improvement.ts` | Step 3: Gemini rewrites + Cartesia TTS → WAV → S3 |
| `pipeline.ts` | Orchestrator: runs steps, updates job status in DB, stores results |
| `routes.ts` | Rewritten API routes |

### Frontend (`apps/web/src/`)

| File | Purpose |
|------|---------|
| `lib/types.ts` | TypeScript types matching server API response shapes |
| `lib/api.ts` | `fetchSessions()`, `fetchSessionDetail()`, `pollJobStatus()` |
| `hooks/useSessionList.ts` | Fetch + state for session list |
| `hooks/useSessionDetail.ts` | Fetch + state for single session results |
| `components/NavBar.tsx` | Top nav with Sessions link |
| `components/SessionList.tsx` | List of past calls |
| `components/SessionDetail.tsx` | Full analysis report page |
| `components/ActionableItem.tsx` | Single actionable item card |
| `components/AudioCompare.tsx` | Side-by-side original vs improved audio players |
| `components/MetricsSummary.tsx` | Speaking time, filler rate, WPM display |

### Config

| File | Purpose |
|------|---------|
| `apps/server/drizzle.config.ts` | Drizzle Kit config for migrations |

### Files to Modify

| File | Change |
|------|--------|
| `apps/server/package.json` | Add deps: `better-auth`, `@google/genai`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@neondatabase/serverless`, `drizzle-orm`, `cartesia`. Dev dep: `drizzle-kit` |
| `apps/server/src/index.ts` | Mount Better Auth handler at `/api/auth/*`, update CORS for credentials, apply `requireAuth` middleware to protected routes |
| `agent/agent.py` | Change `on_close` from subprocess spawn → HTTP POST to server |
| `.env.example` | Add `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AWS_*`, `S3_BUCKET`, `SERVER_URL` |
| `apps/web/src/App.tsx` | Add auth gate (`useSession`), view state machine (sign-in/sign-up/start/call/sessions/session-detail) |
| `apps/web/src/styles.css` | Append styles for auth pages, session list, detail, actionable items, audio compare |
| `package.json` | Remove `setup` analysis sync, remove `analyze`/`analyze:session` scripts |

### Files to Delete (after migration)

| File/Directory | Reason |
|------|--------|
| `analysis/` (entire directory) | Pipeline moved to TypeScript in server |
| `agent/prompts/` | Prompt templates moved to `apps/server/src/analysis/prompts/` |

---

## Authentication (Better Auth)

> **Skill references**: Use these `.agents/skills/` files during implementation:
> - `better-auth-best-practices/SKILL.md` — Server config, Drizzle adapter, Hono route handler, client setup, session management, plugin patterns
> - `create-auth-skill/SKILL.md` — Full scaffolding workflow: planning questions, decision tree, step-by-step implementation guide
> - `email-and-password-best-practices/SKILL.md` — Email/password config, password hashing, reset flows
> - `better-auth-security-best-practices/SKILL.MD` — Rate limiting, CSRF, cookie security, trusted origins

### Server config (`apps/server/src/lib/auth.ts`)

```ts
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../db";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: { enabled: true },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  },
  trustedOrigins: [process.env.WEB_ORIGIN ?? "http://localhost:3000"],
});
```

Key decisions:
- **No email verification** — users sign up and are immediately logged in
- **No password reset** (for now) — can add later per `email-and-password-best-practices` skill
- `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` set via env vars (Better Auth reads them automatically)
- Google OAuth callback URL: `http://localhost:8787/api/auth/callback/google` (register in Google Cloud Console)

### Hono route handler (`apps/server/src/index.ts`)

Mount Better Auth at `/api/auth/*` (before other routes):

```ts
app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));
```

CORS must allow credentials and the auth headers:
```ts
app.use("/api/auth/*", cors({
  origin: WEB_ORIGIN,
  credentials: true,
  allowHeaders: ["Content-Type", "Authorization"],
  allowMethods: ["GET", "POST", "OPTIONS"],
}));
```

### Auth middleware (`apps/server/src/lib/auth-middleware.ts`)

Protects all `/analysis/*` and `/token` routes:

```ts
export async function requireAuth(c, next) {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "Unauthorized" }, 401);
  c.set("user", session.user);
  c.set("session", session.session);
  await next();
}
```

### React client (`apps/web/src/lib/auth-client.ts`)

```ts
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_SERVER_URL ?? "http://localhost:8787",
});

export const { useSession, signIn, signUp, signOut } = authClient;
```

### Auth UI pages

Two new components: `SignIn.tsx` and `SignUp.tsx`. Both offer:
- Email + password form
- "Sign in with Google" button (`signIn.social({ provider: "google", callbackURL: "/" })`)
- Link to switch between sign-in and sign-up

Add to the view state machine:
```ts
type View =
  | { screen: "sign-in" }
  | { screen: "sign-up" }
  | { screen: "start" }
  | { screen: "call"; connectionDetails: ConnectionDetails }
  | { screen: "sessions" }
  | { screen: "session-detail"; sessionId: string };
```

Unauthenticated users see sign-in. Authenticated users see the start screen. `useSession()` hook drives the gate.

### Better Auth database tables

Better Auth auto-creates 4 tables via `npx @better-auth/cli@latest generate` + `drizzle-kit push`:
- **`user`** — id, name, email, emailVerified, image, createdAt, updatedAt
- **`session`** — id, token, expiresAt, ipAddress, userAgent, userId (FK)
- **`account`** — OAuth credentials + password hashes, links users to providers
- **`verification`** — temporary tokens for email verification flows

These are managed by Better Auth, not by us. We just reference `user.id` as a foreign key in our `sessions` table.

### Per-user data scoping

The `sessions` table gets a `user_id` column (FK → `user.id`). All queries filter by `user_id` from the auth session. User A cannot see User B's calls or analysis results.

The agent's `on_close` HTTP POST includes the user identity. The server extracts the authenticated user from the LiveKit room participant data or from a token passed at room creation time.

---

## Database Schema

Three app tables + 4 Better Auth tables in Neon PostgreSQL via Drizzle:

### `sessions`

| Column | Type | Notes |
|--------|------|-------|
| `id` | text PK | Session directory name: `20260414_001456_room-xxx` |
| `user_id` | text NOT NULL | FK → `user.id` (Better Auth user table). All queries filter by this. |
| `room_name` | text NOT NULL | LiveKit room name |
| `created_at` | timestamp NOT NULL | DEFAULT now() |
| `audio_duration` | real NULL | Set after extraction |
| `audio_s3_key` | text NULL | S3 key for audio.ogg |
| `status` | text NOT NULL | `recorded` → `analyzing` → `completed` / `failed` |

### `analysis_jobs`

| Column | Type | Notes |
|--------|------|-------|
| `id` | text PK | UUID, returned as job ID |
| `session_id` | text NOT NULL | FK → sessions |
| `status` | text NOT NULL | `pending` → `extracting` → `computing_metrics` → `analyzing` → `improving` → `completed` / `failed` |
| `current_step` | text NULL | Human-readable step name |
| `error` | text NULL | Error message if failed |
| `started_at` | timestamp NULL | |
| `completed_at` | timestamp NULL | |
| `created_at` | timestamp NOT NULL | DEFAULT now() |

### `analysis_results`

| Column | Type | Notes |
|--------|------|-------|
| `id` | text PK | Same as session_id (1:1) |
| `session_id` | text NOT NULL UNIQUE | FK → sessions |
| `extraction` | jsonb NOT NULL | Full ExtractionResult |
| `metrics` | jsonb NOT NULL | Full ComputedMetrics |
| `analysis` | jsonb NOT NULL | Full AnalysisResult |
| `improvement` | jsonb NOT NULL | Full ImprovementResult |
| `pipeline_version` | text NOT NULL | |
| `created_at` | timestamp NOT NULL | DEFAULT now() |

JSONB because: deeply nested data, read as a whole unit, shape may evolve. No need for normalized tables.

---

## S3 Structure

```
s3://{S3_BUCKET}/
  sessions/
    {session_id}/
      audio.ogg
      improvement_cm_1.wav
      improvement_cm_2.wav
      ...
```

Audio is uploaded to S3 at the start of the pipeline (step 0). The agent saves locally, then the server reads local file and uploads. Improvement WAVs are uploaded after Cartesia generates them.

Frontend never hits S3 directly — the server generates presigned GET URLs (1h expiry) and includes them in the API response.

---

## Pipeline Execution

### Background job model

`POST /analysis/:sessionId/run`:
1. Validate session has `audio.ogg` locally
2. Insert `sessions` row if not exists
3. Insert `analysis_jobs` row with status `pending`
4. Fire `runPipeline(sessionId, jobId)` **without await** (detached promise)
5. Return `{ jobId }` immediately

`runPipeline(sessionId, jobId)`:
1. Update job → `extracting`. Read local audio, upload to S3, store key
2. Upload audio to Gemini Files API, get transcript. Update job → `computing_metrics`
3. Run `computeMetrics()`. Update job → `analyzing`
4. Send transcript + metrics to Gemini, get actionable items. Update job → `improving`
5. Gemini rewrites + Cartesia TTS for each moment, upload WAVs to S3. Update job → `completed`
6. Insert full results into `analysis_results`, update session status to `completed`
7. On any error: set job to `failed` with error message, set session to `failed`

### Porting notes

**Extraction** (`extraction.ts`): `@google/genai` JS SDK — `client.files.upload({ file: blob, config: { mimeType: "audio/ogg" } })`, then `client.models.generateContent()` with `responseMimeType: "application/json"` and `responseSchema` (JSON Schema object, not Pydantic).

**Metrics** (`metrics.ts`): Direct port of `analysis/metrics.py`. Same regex patterns, same filler word lists, same pause threshold (0.5s). The Python regex `(?:^|[,.!?]\s*)phrase(?:\s*[,.!?]|$)` works identically in JavaScript.

**Analysis** (`analysis.ts`): Text-only Gemini call. Build context JSON from extraction segments + computed metrics, interpolate into `analysis.md` prompt.

**Improvement** (`improvement.ts`): Two phases — Gemini rewrites (single call, structured output), then Cartesia TTS per improvement. JS SDK: `client.tts.bytes()` returns async iterator, collect into Buffer, upload to S3.

---

## API Routes

| Method | Path | Description |
|--------|------|-------------|
| POST | `/analysis/:sessionId/run` | Start background analysis, returns `{ jobId }` |
| GET | `/analysis/:sessionId/status` | Poll job status: `{ jobId, status, currentStep, error }` |
| GET | `/analysis/sessions` | List sessions from DB: `{ sessions: [{ id, roomName, createdAt, status, audioDuration }] }` |
| GET | `/analysis/:sessionId` | Full results with presigned S3 URLs for audio |

The `GET /:sessionId` response shape:
```json
{
  "session_id": "...",
  "audio_url": "https://s3...presigned",
  "pipeline_version": "2.0.0",
  "created_at": "...",
  "extraction": { "segments": [...], "audio_duration": 43.2 },
  "metrics": { "turns": [...], "fillers": [...], ... },
  "analysis": { "actionable_items": [...], "summary": "..." },
  "improvement": {
    "improvements": [
      { "critical_moment_id": "cm_1", "audio_url": "https://s3...presigned", ... }
    ]
  }
}
```

Old `GET /:sessionId/audio/:filename` route removed — replaced by presigned S3 URLs.

---

## Agent Changes

`agent/agent.py` `on_close` handler changes from subprocess spawn to HTTP POST:

```python
def on_close(ev) -> None:
    logger.info("Session ended, notifying server for %s", session_id)
    import urllib.request, json
    server_url = os.getenv("SERVER_URL", "http://localhost:8787")
    req = urllib.request.Request(
        f"{server_url}/analysis/{session_id}/run",
        method="POST",
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            data = json.loads(resp.read())
            logger.info("Analysis job started: %s", data.get("jobId"))
    except Exception as e:
        logger.error("Failed to trigger analysis: %s", e)
```

Uses stdlib `urllib.request` — no new dependency on the agent side.

---

## Frontend

### Auth gate

`App.tsx` uses `useSession()` from `better-auth/react` as the top-level gate:
- `isPending` → show loading spinner
- No session → show `SignIn` or `SignUp` (toggled by local state)
- Session exists → show the app (start screen / call / sessions / detail)

All fetch calls in `lib/api.ts` must include `credentials: "include"` so the Better Auth session cookie is sent.

### Routing

Extend the existing state-based rendering (no React Router). Add a `view` discriminated union:

```ts
type View =
  | { screen: "sign-in" }
  | { screen: "sign-up" }
  | { screen: "start" }
  | { screen: "call"; connectionDetails: ConnectionDetails }
  | { screen: "sessions" }
  | { screen: "session-detail"; sessionId: string };
```

App.tsx renders based on `view.screen`. NavBar always visible (when authenticated), shows user name/email + sign out button.

### Session List

- Fetches `GET /analysis/sessions`
- Rows show: date (parsed from session ID), room name, status, duration (if available)
- Click row → navigate to detail

### Session Detail

Layout top to bottom:
1. **Header**: session date + duration
2. **Summary card**: the single most important focus area (from `analysis.summary`)
3. **Actionable items**: 3-5 cards, each showing:
   - Layer badge (clarity / signal-to-noise / delivery) — color-coded
   - Timestamp range
   - Original text (blockquote)
   - Problem + action descriptions
   - Improved text
   - AudioCompare: original segment (`audio.ogg#t=start,end`) vs improvement WAV
4. **Metrics section**: speaking time, filler rate, avg WPM

### Styling — Neumorphism Design System

> **Skill reference**: `.claude/skills/design/SKILL.md` (Neumorphism). Every new frontend component must follow this design skill. The existing screens (start screen, call panel) will be restyled to match.

**Foundations** (from the skill):
- **Fonts**: Space Mono (primary + display), JetBrains Mono (mono). Add via Google Fonts `<link>` in `index.html`
- **Color tokens** (define as CSS custom properties in `styles.css`):
  - `--primary: #006666`
  - `--secondary: #F1F2F5`
  - `--success: #00A63D`
  - `--warning: #FE9900`
  - `--danger: #FF2157`
  - `--surface: #E7E5E4` (the base monochromatic surface)
  - `--text: #1E2938`
- **Style**: minimal, clean, high-contrast, playful, matrix
- **Density**: compact

**Neumorphism core technique** — soft, extruded elements with dual shadows on monochromatic surfaces:
```css
/* Raised/extruded element */
box-shadow:
  -6px -6px 12px rgba(255, 255, 255, 0.7),
   6px  6px 12px rgba(0, 0, 0, 0.1);

/* Pressed/inset element (inputs, active states) */
box-shadow:
  inset -4px -4px 8px rgba(255, 255, 255, 0.7),
  inset  4px  4px 8px rgba(0, 0, 0, 0.1);
```

All surfaces use `--surface` as their base color so shadows read as extrusion, not floating cards.

**Component rules** (per skill):
- Required states: default, hover, focus-visible, active, disabled, loading, error
- Every interactive element must have visible focus-visible (2px outline using `--primary`)
- Hit areas must be ≥44×44px
- WCAG 2.2 AA contrast minimums
- Design for empty / loading / error states — not just the happy path

**Components to build with neumorphism**:
- Auth pages: neumorphic card containing the form, inset inputs, raised primary button
- NavBar: top bar using raised surface with slight shadow
- Session rows: raised cards that depress (inset shadow) on hover
- Actionable item cards: raised cards; layer badges as small inset pills using `--primary`, `--warning`, `--danger` or similar semantic mapping
- Audio players: native `<audio controls>` wrapped in neumorphic containers
- Metrics tiles: raised tiles arranged in a grid
- Buttons: raised by default, inset on press
- Inputs: inset from surface (looks pressed-in)

**Layer badge color mapping** (using design tokens):
- `clarity` → `--primary` (#006666 teal)
- `signal_to_noise` → `--warning` (#FE9900)
- `delivery` → `--info` (pick a fourth token or use desaturated primary)

**Authoring workflow** when implementing each component, per the skill:
1. Restate design intent in one sentence
2. Define tokens / constraints
3. Specify anatomy, states, variants
4. Add accessibility acceptance criteria
5. Note anti-patterns
6. End with a QA checklist

**Anti-patterns to avoid** (per skill):
- Low contrast text on the monochromatic surface (test against WCAG AA)
- Inconsistent spacing rhythm
- Decorative motion without purpose
- Mixing neumorphism with other visual metaphors (no glassmorphism, no flat material)
- Inaccessible hit areas

The existing `styles.css` (green/gray palette) will be replaced in Phase D. Keep the existing layout primitives (`.start-screen`, `.call-shell`) but restyle their tokens and shadows to match neumorphism.

---

## New Environment Variables

```env
# Database (Neon)
DATABASE_URL=postgresql://user:pass@ep-xxx.us-east-2.aws.neon.tech/dbname?sslmode=require

# Better Auth
BETTER_AUTH_SECRET=<generate with: openssl rand -base64 32>
BETTER_AUTH_URL=http://localhost:8787

# Google OAuth (register at console.cloud.google.com)
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# AWS S3
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_REGION=us-east-1
S3_BUCKET=voice-agent-recordings

# Server URL (used by agent to trigger analysis)
SERVER_URL=http://localhost:8787
```

## New Dependencies

**`apps/server/package.json`:**
```json
"dependencies": {
  "better-auth": "^1.6.0",
  "@google/genai": "^1.0.0",
  "@aws-sdk/client-s3": "^3.0.0",
  "@aws-sdk/s3-request-presigner": "^3.0.0",
  "@neondatabase/serverless": "^0.10.0",
  "drizzle-orm": "^0.40.0",
  "cartesia": "^1.0.0"
},
"devDependencies": {
  "drizzle-kit": "^0.30.0"
}
```

No new frontend dependencies (`better-auth/react` is included in the core `better-auth` package).

---

## Implementation Order

### Phase A — Infrastructure (DB + S3 + Auth)

> **Skills to reference**: `better-auth-best-practices`, `create-auth-skill`, `better-auth-security-best-practices`

1. Install all new server dependencies (`better-auth`, `@google/genai`, `@aws-sdk/*`, `@neondatabase/serverless`, `drizzle-orm`, `cartesia`, `drizzle-kit`)
2. `apps/server/src/db/schema.ts` — Drizzle table definitions (app tables only: `sessions`, `analysis_jobs`, `analysis_results`)
3. `apps/server/src/db/index.ts` — Drizzle client with Neon driver
4. `apps/server/drizzle.config.ts` — Drizzle Kit config
5. `apps/server/src/lib/auth.ts` — Better Auth config: Drizzle adapter (provider `"pg"`), `emailAndPassword: { enabled: true }`, Google social provider, `trustedOrigins`
6. Run `npx @better-auth/cli@latest generate --output apps/server/src/db/auth-schema.ts` to generate Better Auth's 4 tables as Drizzle schema
7. Run `drizzle-kit push` to create all tables (app + auth) in Neon
8. Mount auth handler in `apps/server/src/index.ts`: `app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw))`
9. `apps/server/src/lib/auth-middleware.ts` — `requireAuth` middleware
10. Apply `requireAuth` to `/analysis/*` and `/token` routes
11. Verify: `GET http://localhost:8787/api/auth/ok` returns `{ status: "ok" }`
12. `apps/server/src/lib/s3.ts` — upload, download, presign helpers
13. Update `.env.example` with all new vars

### Phase B — Analysis Pipeline (TypeScript port)
14. `apps/server/src/analysis/types.ts` — all interfaces
15. `apps/server/src/analysis/prompts.ts` — prompt loader
16. Move prompt templates to `apps/server/src/analysis/prompts/`
17. `apps/server/src/lib/gemini.ts` — client singleton
18. `apps/server/src/lib/cartesia.ts` — client singleton
19. `apps/server/src/analysis/extraction.ts` — port from `analysis/extraction.py`
20. `apps/server/src/analysis/metrics.ts` — port from `analysis/metrics.py`
21. `apps/server/src/analysis/analysis.ts` — port from `analysis/analysis.py`
22. `apps/server/src/analysis/improvement.ts` — port from `analysis/improvement.py`
23. `apps/server/src/analysis/pipeline.ts` — orchestrator with DB job tracking
24. `apps/server/src/analysis/routes.ts` — rewrite with new endpoints (all queries filter by `user_id`)

### Phase C — Agent Integration
25. Update `agent/agent.py` — `on_close` sends HTTP POST instead of subprocess
26. Add `SERVER_URL` to `.env.example`

### Phase D — Frontend Auth + UI

> **Skills to reference**:
> - `.claude/skills/design/SKILL.md` (Neumorphism) — **apply to every component built in this phase**. Define the color tokens + Space Mono font + shadow recipes in `styles.css` before building individual components. Follow the authoring workflow: state intent → define tokens → specify anatomy/states → accessibility criteria → anti-patterns → QA checklist.
> - `.agents/skills/email-and-password-best-practices/SKILL.md` — for sign-up/sign-in form patterns

27. **Design foundations first**: Replace `apps/web/src/styles.css` with neumorphism tokens (CSS custom properties for colors, fonts, shadows, spacing). Add Space Mono + JetBrains Mono via `<link>` in `apps/web/index.html`. Write shadow recipes (raised, inset, focus ring) as reusable class utilities.
28. `apps/web/src/lib/auth-client.ts` — Better Auth React client (`createAuthClient` from `better-auth/react`)
29. `apps/web/src/components/SignIn.tsx` — email/password form + Google OAuth button (neumorphic card + inset inputs + raised button)
30. `apps/web/src/components/SignUp.tsx` — name + email/password form + Google OAuth button (same neumorphic treatment)
31. `apps/web/src/lib/types.ts` — API response types
32. `apps/web/src/lib/api.ts` — fetch helpers (include credentials in requests)
33. `apps/web/src/hooks/useSessionList.ts`
34. `apps/web/src/hooks/useSessionDetail.ts`
35. `apps/web/src/components/NavBar.tsx` — neumorphic top bar with user info + sign out button
36. `apps/web/src/components/SessionList.tsx` — raised neumorphic session rows
37. `apps/web/src/components/ActionableItem.tsx` — neumorphic card with layer badge pill
38. `apps/web/src/components/AudioCompare.tsx` — neumorphic wrapper around native audio elements
39. `apps/web/src/components/MetricsSummary.tsx` — grid of raised neumorphic stat tiles
40. `apps/web/src/components/SessionDetail.tsx` — full report page composing the above
41. Refactor `apps/web/src/App.tsx` — auth gate (`useSession`), view state machine, new components
42. Per-component QA pass — verify every component has default / hover / focus-visible / active / disabled / loading / error states and meets WCAG AA contrast on the `--surface` background

### Phase E — Cleanup
43. Delete `analysis/` directory (Python pipeline)
44. Delete `agent/prompts/` (moved to server)
45. Update root `package.json` — remove `analyze`/`analyze:session`/`setup` scripts

---

## Verification

1. **DB**: `drizzle-kit push` succeeds, all tables (app + Better Auth) created in Neon
2. **Auth health**: `GET http://localhost:8787/api/auth/ok` returns `{ status: "ok" }`
3. **Sign up**: Create account with email/password via frontend, verify user row in DB
4. **Google OAuth**: Click "Sign in with Google", complete flow, verify account linked in DB
5. **Auth gate**: Unauthenticated requests to `/analysis/*` return 401
6. **S3**: Upload a test file, generate presigned URL, verify it loads in browser
7. **Pipeline**: `POST /analysis/:sessionId/run` (authenticated) → poll status → reaches `completed`
8. **Per-user scoping**: User A's sessions are not visible to User B
9. **Results**: `GET /analysis/:sessionId` returns full JSON with presigned audio URLs
10. **Agent trigger**: End a call, verify server receives POST and starts analysis
11. **Frontend**: Sign in → navigate to Sessions → see list → click into detail → play audio clips
12. **End-to-end**: Sign in → start call → talk → end call → analysis auto-runs → navigate to Sessions → see results → play original + improved audio
