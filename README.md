# CineForgeAI

CineForgeAI is an open-source short-drama production workstation. It turns scripts into structured story assets, storyboard frames, AI image prompts, generated images, and video-generation tasks through a React frontend and a Node.js backend.

The project is designed for researchers, creators, and builders who want to study or extend an AI-assisted script-to-video workflow.

## Features

- Script upload and project management
- Script parsing for characters, scenes, props, storyboards, and render prompts
- Character, scene, prop, frame, and storyboard asset workspaces
- AI prompt generation for images and videos
- Pluggable image providers: Gemini 3 Pro / 302.AI and Seedream 4.5
- Pluggable video providers: Kling, Sora-2 compatible APIs, and Doubao Seedance
- Local file-based project storage for generated assets and task metadata
- React + Vite interface with Tailwind CSS and shadcn/ui components

## Tech Stack

- Frontend: React 18, Vite 6, TanStack React Query, React Router, Tailwind CSS, shadcn/ui
- Backend: Node.js, Express, ES Modules, Multer, dotenv
- Storage: local filesystem under `backend/data/`

## Repository Structure

```text
.
├── backend/                  # Express API and AI provider integrations
│   ├── config/               # App, prompt, image, and video provider config
│   ├── routes/               # API routes
│   ├── services/             # Business logic and generation queues
│   └── utils/                # Shared backend helpers
├── frontend/                 # React + Vite application
│   └── src/
├── env.example.txt           # Environment variable template
└── 环境变量与密钥配置说明.md      # Environment and secret configuration guide
```

## Quick Start

### Requirements

- Node.js 18+
- npm
- API keys for the AI providers you want to use

### 1. Clone the Repository

```bash
git clone https://github.com/sorakiii/cineforge-ai.git
cd cineforge-ai
```

### 2. Configure Environment Variables

Copy the backend section from `env.example.txt` into `backend/.env`, then replace placeholder values with your own provider credentials.

Copy the frontend section from `env.example.txt` into `frontend/.env.local`.

Read `环境变量与密钥配置说明.md` before using real keys. Never commit real secrets.

### 3. Start the Backend

```bash
cd backend
npm install
npm run dev
```

The backend runs at `http://localhost:3001` by default.

### 4. Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173` by default.

## Environment Variables

The complete variable list lives in `env.example.txt`. Common backend variables include:

- `CHAT_BASE_URL`
- `CHAT_API_KEY`
- `GEMINI_API_KEY`
- `SEEDREAM_API_KEY`
- `KLING_ACCESS_KEY`
- `KLING_SECRET_KEY`
- `SORA2_BASE_URL`
- `SORA2_API_KEY`
- `SORA2_MODEL`
- `DOUBAO_SEEDANCE_API_KEY`

Frontend variables must use the `VITE_` prefix and must not contain secrets.

## API Overview

The backend exposes APIs under `/api`, including:

- `GET /api/health`
- `POST /api/projects`
- `GET /api/projects`
- `GET /api/projects/:id`
- `DELETE /api/projects/:id`
- `POST /api/projects/:id/parse`
- `GET /api/storyboards`
- `POST /api/storyboards`
- `POST /api/image-gen`
- `GET /api/image-gen/:taskId`
- `POST /api/video-gen`
- `GET /api/video-gen/:taskId`

See `backend/README.md` for more detailed API notes.

## Data Storage

Generated projects, parsed scripts, images, videos, and task files are stored locally under `backend/data/`. Temporary generation files live under `backend/temp/`.

Both directories are ignored by git because they may contain private scripts, generated media, provider responses, and other user data.

## Security Notes

- Do not commit `backend/.env`, `frontend/.env.local`, logs, generated media, or user scripts.
- Treat AI provider responses and task logs as potentially sensitive.
- Rotate any key that may have been used during private development before making a fork or deployment public.
- Use provider endpoints and models according to each provider's terms.

## Development

Backend:

```bash
cd backend
npm install
npm run dev
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Build frontend:

```bash
cd frontend
npm run build
```

## Roadmap Ideas

- Add automated tests for provider adapters and queue behavior
- Add Docker Compose for one-command local startup
- Add provider capability metadata in the UI
- Add import/export for project archives
- Add deployment examples

## License

MIT License. See `LICENSE`.
