# PDF Q&A and summarization API

Production-style Node.js backend: Express, **Sequelize** (PostgreSQL) with **pgvector**, **Gemini** (`gemini-2.5-flash` + `gemini-embedding-001` by default), JWT auth, and PDF upload via Multer.

## Prerequisites

- Node.js 18+
- PostgreSQL 15+ with the [pgvector](https://github.com/pgvector/pgvector) extension
- A [Google AI Studio](https://aistudio.google.com/) API key (`GEMINI_API_KEY`)

## Local setup

### 1. Install pgvector

Use a Postgres image or package that includes pgvector, or install the extension on your server. Example with Docker:

```bash
docker run --name pdfqa-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=pdfqa -p 5432:5432 -d pgvector/pgvector:pg16
```

### 2. Apply schema

```bash
psql "postgresql://postgres:postgres@localhost:5432/pdfqa" -f db/schema.sql
```

If you already applied an older `schema.sql` without `users.name`, run once:

```bash
psql "postgresql://postgres:postgres@localhost:5432/pdfqa" -f db/migrations/001-add-user-name.sql
```

### 3. Environment

Copy `.env.example` to `.env` and set:

| Variable        | Description                          |
|-----------------|--------------------------------------|
| `GEMINI_API_KEY`| Google Generative Language API key   |
| `GEMINI_CHAT_MODEL` | Optional; text/RAG model for `generateContent`. Default **`gemini-2.5-flash`**. |
| `DATABASE_URL`  | PostgreSQL connection string         |
| `JWT_SECRET`    | Long random secret for signing JWTs  |
| `PORT`          | Optional; defaults to `3000`         |
| `CORS_ORIGIN`   | Optional; defaults to `*`            |
| `EMBEDDING_CONCURRENCY` | Optional; parallel chunk embed calls during upload. Default **`1`** (safest for free-tier quotas). Raise slowly (e.g. `2`) if your plan allows. |
| `GEMINI_MAX_RETRIES` | Optional; retries on **429** for embed + chat. Default **`4`** (max 8). |
| `GEMINI_RETRY_BASE_MS` | Optional; base delay in ms for backoff. Default **`1200`**. |
| `GEMINI_RETRY_MAX_WAIT_MS` | Optional; max ms to wait between retries. Default **`12000`**. |

Embeddings use **`gemini-embedding-001`** with **768** output dimensions, matching `VECTOR(768)` in `db/schema.sql`.

If uploads return **429** / quota errors, keep `EMBEDDING_CONCURRENCY=1`, wait a few minutes, use a smaller PDF, or upgrade limits: [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits).

**Plans / billing:** Your app does **not** turn on a Google plan. Whatever is linked to **`GEMINI_API_KEY`** in [Google AI Studio](https://aistudio.google.com/) (or Cloud billing) controls quotas. Watch the **terminal** while uploading: you should see `[embed] Gemini rate limit…` lines during backoff; if Postman “hangs”, increase **Settings → request timeout** (large PDFs = many sequential embed calls).

### 4. Run the API

```bash
npm install
npm start
```

Health check: `GET http://localhost:3000/health`

---

## API reference (Postman-ready)

Base URL: `http://localhost:3000`  
Protected routes need header: `Authorization: Bearer <token>`

### 1. `POST /auth/register`

**Request (JSON)**

```json
{
  "email": "user@example.com",
  "password": "securepass123",
  "name": "Ada Lovelace"
}
```

**Response (201)**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "email": "user@example.com",
    "name": "Ada Lovelace"
  }
}
```

**Errors:** `400` validation (invalid email, short password, missing/empty name), `409` email already exists.

---

### 2. `POST /auth/login`

**Request (JSON)**

```json
{
  "email": "user@example.com",
  "password": "securepass123"
}
```

**Response (200)**

```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "email": "user@example.com",
      "name": "Ada Lovelace"
    }
  }
}
```

**Errors:** `401` invalid credentials.

---

### 3. `POST /upload` (protected)

**Request:** `multipart/form-data`  
- Field name: **`file`** (PDF only, max 25 MB)

**Postman:** Body → form-data → key `file` (type File) → choose PDF.

**Response (201)**

```json
{
  "success": true,
  "data": {
    "documentId": 3,
    "filename": "report.pdf",
    "chunkCount": 42
  }
}
```

**Flow:** PDF text → chunks (~1000–1500 chars, 200 overlap) → Gemini embeddings → rows in `chunks` with `embedding <-> vector`.

**Errors:** `400` not PDF / missing file, `401` missing JWT, `413` file too large, `422` no extractable text.

---

### 4. `POST /ask` (protected)

**Request (JSON)**

```json
{
  "question": "What are the main conclusions in the uploaded documents?"
}
```

**Response (200)**

```json
{
  "success": true,
  "data": {
    "answer": "Based on excerpts [1] and [3], the main conclusions are ...",
    "sources": [
      { "chunkId": 12, "documentId": 3, "distance": 0.84 },
      { "chunkId": 15, "documentId": 3, "distance": 0.91 }
    ]
  }
}
```

**RAG:** question embedding → `ORDER BY embedding <-> $1::vector LIMIT 5` over **your** documents → context + question → **`GEMINI_CHAT_MODEL`** (default `gemini-2.5-flash`).

**Errors:** `400` empty question, `404` no chunks for user, `502` Gemini failure.

---

### 5. `GET /documents` (protected)

**Response (200)**

```json
{
  "success": true,
  "data": {
    "documents": [
      {
        "id": 3,
        "filename": "report.pdf",
        "created_at": "2026-04-26T12:00:00.000Z",
        "chunk_count": 42
      }
    ]
  }
}
```

---

### 6. `POST /summarize` (protected)

Hierarchical summarization: batch **chunk summaries** (via Gemini), optional condensation if very long, then a **final** document summary.

**Request (JSON)**

```json
{
  "documentId": 3
}
```

**Response (200)**

```json
{
  "success": true,
  "data": {
    "documentId": 3,
    "chunkCount": 42,
    "levelOneSummaries": ["Summary of chunks 1-6 ...", "Summary of chunks 7-12 ..."],
    "summary": "Executive overview ...\n\nKey themes:\n- ..."
  }
}
```

**Errors:** `400` invalid `documentId`, `404` document not owned by user, `422` no chunks.

---

## Project layout

```
routes/          HTTP routers
controllers/     Request/response handling
services/        Business logic (auth, PDF, RAG, Gemini, summaries)
models/          Sequelize models (User, Document, Chunk) + associations
middlewares/     JWT, uploads, errors, 404
db/              sequelize.js (connection) + schema.sql
utils/           Chunking, vectors, async helpers
app.js           Express app
server.js        Entrypoint (loads models before app)
```

Schema remains in `db/schema.sql` (no `sequelize.sync` in production). **`Chunk.embedding`** is `vector(768)` in Postgres; the Chunk model omits that column so ORM queries never select it—inserts and `<->` search use parameterized raw SQL.

## Security notes

- Passwords hashed with **bcrypt** (12 rounds).
- Use a strong `JWT_SECRET` and HTTPS in production.
- Tune `express.json` limits and upload size for your deployment.

## License

MIT (adjust as needed for your project).
