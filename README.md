# 心流造物短剧平台

<p align="center">
  <img src="./docs/assets/readme-hero.svg" alt="心流造物短剧平台" width="100%" />
</p>

<p align="center">
  一站式 AI 短剧制作平台，让短剧创作从剧本解析、资产设定、分镜制作到定帧延展和视频生成形成完整生产链路。
</p>

<p align="center">
  <a href="http://short-series.web.qrqy.net/projects/5726f667-2ee2-4b47-8b73-93a10ef7b09b?tab=videos">在线体验</a>
  ·
  <a href="#功能指南">功能截图</a>
  ·
  <a href="#快速开始">快速开始</a>
  ·
  <a href="#english-overview">English</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/License-MIT-111827?style=for-the-badge" alt="License MIT" />
  <img src="https://img.shields.io/badge/React-18-149eca?style=for-the-badge" alt="React 18" />
  <img src="https://img.shields.io/badge/Vite-6-646cff?style=for-the-badge" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Node.js-Express-43853d?style=for-the-badge" alt="Node.js Express" />
  <img src="https://img.shields.io/badge/AI-Short%20Drama-7c3aed?style=for-the-badge" alt="AI Short Drama" />
</p>

## Contents

- [平台介绍](#平台介绍)
- [平台价值](#平台价值)
- [核心流程](#核心流程)
- [功能概览](#功能概览)
- [功能指南](#功能指南)
- [适用场景](#适用场景)
- [技术栈](#技术栈)
- [快速开始](#快速开始)
- [环境变量](#环境变量)
- [安全说明](#安全说明)
- [English Overview](#english-overview)

## 平台介绍

**心流造物短剧平台**面向短剧、微短剧、影视预演和 AI 视频创作场景，提供从剧本文本到可视化镜头生产的工作台能力。平台围绕“剧本理解、视觉资产、分镜拆解、画面生成、视频制作”构建创作流程，帮助创作者、导演、制片团队和内容运营团队把传统依赖人工拆解的前期工作，转化为更结构化、更可复用、更易协作的 AI 生产流程。

在心流造物短剧平台中，用户可以上传剧本并进行解析，系统会围绕场次、人物、场景、道具、空间关系、分镜脚本和视觉渲染等内容形成可管理的生产资产。创作团队可以在同一个项目空间中持续完善角色设定、场景设定、镜头语言和定帧画面，并进一步推进到视频生成阶段。

## 平台价值

- **降低短剧前期制作成本**：将剧本拆解、场次梳理、角色/场景/道具整理等工作集中到一个工作台中，减少重复沟通和手工整理。
- **提升视觉开发效率**：围绕人物库、场景库、定帧图和视觉渲染建立统一资产池，方便团队快速形成风格参考和画面基准。
- **让分镜生产更结构化**：从场次到镜头，再到定帧和视频生成，平台把创意拆解为可追踪、可编辑、可复用的生产单元。
- **支持 AI 原生创作流程**：心流造物不仅是素材管理工具，更是连接剧本理解、视觉生成和视频生成的 AI 短剧生产系统。
- **适合团队协作与项目沉淀**：每个短剧项目都拥有独立资产与分镜链路，便于后续复盘、迭代和多项目管理。

## 核心流程

```mermaid
flowchart LR
    A["创建短剧项目"] --> B["上传并解析剧本"]
    B --> C["生成场次与剧本结构"]
    C --> D["沉淀人物库、场景库、道具库"]
    C --> E["生成空间拓扑、分镜脚本、视觉渲染"]
    E --> F["分镜制作"]
    F --> G["定帧延展"]
    G --> H["视频生成"]
```

## 功能概览

| 模块 | 说明 |
| --- | --- |
| 项目管理 | 创建和管理短剧项目，按项目组织剧本、资产、分镜和生成结果。 |
| 剧集管理 | 支持上传 `.txt`、`.md`、`.docx` 剧本文件，并在工作台中预览和解析。 |
| 剧本解析 | 将剧本拆分为场次、分场、空间拓扑、分镜脚本和视觉渲染任务。 |
| 人物库 | 从剧本中提取人物，并维护角色形象、文字设定和多视图参考。 |
| 场景库 | 从剧本中提取场景，生成场景图、多角度图和可复用的视觉描述。 |
| 道具库 | 管理剧本中的关键道具，为后续镜头生成提供资产参考。 |
| 分镜制作 | 按场次管理镜头，维护景别、画面描述和生成配置。 |
| 定帧延展 | 基于分镜定帧生成延展图、裁剪图和镜头画面参考。 |
| 视频生成 | 基于定帧图片生成视频，并按镜头维度管理生成状态。 |
| 深色模式 | 支持明暗主题切换，适配不同创作环境。 |

## 功能指南

### 1. 项目列表

![项目列表](./docs/assets/screenshots/01-project-list.png)

进入心流造物短剧平台后，用户可以在“我的项目”中查看已有短剧项目，并创建新项目。每个项目对应一部短剧或一个剧集单元，项目内独立管理剧本、资产、分镜和生成任务。

### 2. 上传剧本

![上传剧本](./docs/assets/screenshots/02-script-upload.png)

在项目工作台中进入“剧集管理”，可以上传剧本文件。平台支持常见文本和文档格式，并提供剧本预览区域，便于用户在解析前确认剧本内容。

### 3. 剧本解析与空间拓扑

![剧本解析与空间拓扑](./docs/assets/screenshots/03-script-analysis.png)

剧本解析后，平台会生成分集/分场列表，并为每个场次提供空间拓扑、分镜脚本和视觉渲染入口。空间拓扑用于梳理角色、道具与场景之间的位置关系，帮助团队更快理解场面调度。

### 4. 人物库

![人物库](./docs/assets/screenshots/04-character-library.png)

人物库用于沉淀角色资产。用户可以从剧本中提取人物，生成正视图、三视图等视觉参考，并保留角色外貌、服装、气质和表演特征描述，为后续镜头生成提供一致的人物基准。

### 5. 场景库

![场景库](./docs/assets/screenshots/05-scene-library.png)

场景库用于管理短剧中的关键空间。平台可以从剧本中提取场景，并生成场景图、多角度图和详细环境描述，帮助团队快速建立统一的美术方向。

### 6. 道具库

![道具库](./docs/assets/screenshots/06-prop-library.png)

道具库用于管理剧本中具有叙事价值或视觉识别度的道具。道具资产可与人物、场景和镜头描述联动，为后续分镜和视频生成提供更完整的画面信息。

### 7. 分镜制作

![分镜制作](./docs/assets/screenshots/07-storyboard.png)

分镜制作模块以场次为单位管理镜头。用户可以配置全局提示词、图片比例，并进入具体定帧工作台，为每个镜头生成画面参考。

### 8. 定帧延展

![定帧延展](./docs/assets/screenshots/08-keyframe-extension.png)

定帧延展用于管理分镜的定帧画面。平台支持查看原始图、延展图和裁剪图，并可批量生成延展图，让镜头画面更适合不同视频比例和后续动画生成。

### 9. 视频生成

![视频生成](./docs/assets/screenshots/09-video-generation.png)

视频生成模块基于定帧图片推进视频制作。平台按场次和镜头展示生成状态，用户可以逐个镜头配置参数、检查是否已有定帧，并管理视频生成流程。

## 适用场景

- 短剧和微短剧项目前期视觉开发
- 剧本拆解、场次分析和分镜脚本生成
- AI 影视预演、动态分镜和镜头画面探索
- 角色、场景、道具资产的统一管理
- 内容团队、导演团队、制片团队的协作式创作

## 技术栈

- 前端：React 18、Vite 6、TanStack React Query、React Router、Tailwind CSS、shadcn/ui
- 后端：Node.js、Express、ES Modules、Multer、dotenv
- 存储：本地文件系统，默认位于 `backend/data/`
- AI 生成：文本解析、图片生成、视频生成 Provider 可配置接入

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

## 安全说明

- 不要提交 `backend/.env`、`frontend/.env.local`、日志、生成媒体或用户剧本。
- AI Provider 的请求、响应和任务日志都应视为潜在敏感信息。
- 如果你曾在私有开发阶段使用过真实密钥，公开 fork 或部署前建议先轮换密钥。
- 请根据各服务商条款使用对应 endpoint、模型与生成能力。

## 项目状态

心流造物短剧平台目前已完成项目管理、剧本上传与解析、人物库、场景库、道具库、分镜制作、定帧延展、视频生成和主题切换等核心能力，适合用于 AI 短剧制作流程展示、产品演示和团队内部创作生产。

## English Overview

**Xinliu Creation Short Series Platform** is an AI-powered production workspace for short-form drama. It connects script parsing, character and scene asset libraries, storyboard production, keyframe extension, and video generation into one end-to-end workflow.

The platform is designed for short-form drama, micro-drama, film previsualization, and AI video production teams. It turns scripts into structured production assets, helping creators move from raw text to visual planning, shot design, keyframe generation, and video creation within a single project workspace.

### English Features

- Project management for short-series production
- Script upload, preview, and structured parsing
- Character, scene, and prop asset libraries
- Spatial topology, storyboard script, and visual rendering workflows
- Storyboard production by scene and shot
- Keyframe extension for original, extended, and cropped frames
- Video generation from keyframes with shot-level status tracking
- Configurable image and video generation providers

### License

MIT License. See `LICENSE`.
