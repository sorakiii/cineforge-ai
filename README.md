# CineForgeAI

> 中文说明优先。English documentation is available below.

CineForgeAI 是一个开源的短剧 AI 生产工作台，面向短剧创作者、AI 视频研究者和应用开发者。它通过 React 前端与 Node.js 后端，把剧本拆解、资产提取、分镜管理、AI 图片提示词、图片生成和视频生成任务串成一套可研究、可改造、可本地运行的工作流。

这个项目适合用来研究「剧本到视频」链路中的工程组织方式，也适合继续扩展为自己的短剧生产工具、AI 生成管线或多模型实验平台。

## 功能特性

- 剧本上传与项目管理
- 剧本结构解析，提取角色、场景、道具、分镜与渲染提示词
- 角色、场景、道具、定帧、分镜等资产工作区
- 图片与视频生成提示词管理
- 图片生成 Provider：Gemini 3 Pro / 302.AI、Seedream 4.5
- 视频生成 Provider：可灵、Sora-2 兼容接口、豆包 Seedance
- 基于本地文件系统的项目数据、生成资产与任务元数据存储
- React + Vite + Tailwind CSS + shadcn/ui 前端界面

## 技术栈

- 前端：React 18、Vite 6、TanStack React Query、React Router、Tailwind CSS、shadcn/ui
- 后端：Node.js、Express、ES Modules、Multer、dotenv
- 存储：本地文件系统，默认位于 `backend/data/`

## 项目结构

```text
.
├── backend/                  # Express API 与 AI Provider 接入
│   ├── config/               # 应用、提示词、图片与视频 Provider 配置
│   ├── routes/               # API 路由
│   ├── services/             # 业务逻辑、生成服务与任务队列
│   └── utils/                # 后端工具函数
├── frontend/                 # React + Vite 前端应用
│   └── src/
├── env.example.txt           # 环境变量模板
└── 环境变量与密钥配置说明.md      # 环境变量与密钥配置说明
```

## 快速开始

### 环境要求

- Node.js 18+
- npm
- 你计划使用的 AI Provider API Key

### 1. 克隆项目

```bash
git clone https://github.com/sorakiii/cineforge-ai.git
cd cineforge-ai
```

### 2. 配置环境变量

从 `env.example.txt` 复制后端相关变量到 `backend/.env`，并把占位符替换成你自己的服务商密钥。

从 `env.example.txt` 复制前端相关变量到 `frontend/.env.local`。

使用真实密钥前，请先阅读 `环境变量与密钥配置说明.md`。不要把真实密钥提交到仓库。

### 3. 启动后端

```bash
cd backend
npm install
npm run dev
```

后端默认运行在 `http://localhost:3001`。

### 4. 启动前端

另开一个终端：

```bash
cd frontend
npm install
npm run dev
```

前端默认运行在 `http://localhost:5173`。

## 环境变量

完整变量列表以 `env.example.txt` 为准。常用后端变量包括：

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

前端变量必须使用 `VITE_` 前缀，并且不得包含任何密钥。

## API 概览

后端 API 统一位于 `/api` 下，主要包括：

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

更详细的后端接口说明见 `backend/README.md`。

## 数据存储

项目数据、剧本解析结果、图片、视频和任务文件默认存储在 `backend/data/` 下。临时生成文件存储在 `backend/temp/` 下。

这两个目录默认被 git 忽略，因为其中可能包含私有剧本、生成素材、服务商响应、日志或其他用户数据。

## 安全说明

- 不要提交 `backend/.env`、`frontend/.env.local`、日志、生成媒体或用户剧本。
- AI Provider 的请求、响应和任务日志都应视为潜在敏感信息。
- 如果你曾在私有开发阶段使用过真实密钥，公开 fork 或部署前建议先轮换密钥。
- 请根据各服务商条款使用对应 endpoint、模型与生成能力。

## 开发命令

后端：

```bash
cd backend
npm install
npm run dev
```

前端：

```bash
cd frontend
npm install
npm run dev
```

构建前端：

```bash
cd frontend
npm run build
```

## 后续可扩展方向

- 为 Provider 适配器与任务队列补充自动化测试
- 增加 Docker Compose，实现一键本地启动
- 在 UI 中展示 Provider 能力、价格、分辨率与限制信息
- 增加项目归档导入/导出能力
- 补充部署示例

## 许可证

MIT License。详见 `LICENSE`。

---

# CineForgeAI English Documentation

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

## License

MIT License. See `LICENSE`.
