# 剧本到视频生成后端服务

## 项目简介

这是一个基于 Node.js + Express 的后端服务，用于处理剧本上传、解析、以及生成提示词、图片和视频的完整流程。

## 技术栈

- Node.js (ES Modules)
- Express.js 4.18.2
- Multer - 文件上传处理
- UUID - 唯一标识生成
- CORS - 跨域支持
- dotenv - 环境变量管理

## 项目结构

```
backend/
├── config/          # 配置文件
│   ├── index.js
│   ├── aiConfigs.js
│   ├── imageProviders.js
│   └── videoProviders.js
├── routes/          # API 路由
│   ├── index.js
│   ├── projects.js
│   ├── storyboards.js
│   ├── generation.js
│   ├── imageGeneration.js
│   └── videoGeneration.js
├── services/        # 业务逻辑服务层
│   ├── projectService.js
│   ├── parseService.js
│   ├── storyboardService.js
│   ├── generationService.js
│   ├── imageGenerationService.js
│   ├── videoGenerationService.js
│   ├── imageTaskQueue.js
│   ├── videoTaskQueue.js
│   ├── aiCaller.js
│   └── providers/   # AI 服务提供商
│       ├── index.js
│       ├── BaseImageProvider.js
│       ├── BaseVideoProvider.js
│       ├── Gemini3ProProvider.js
│       ├── Seedream45Provider.js
│       └── KlingProvider.js
├── utils/           # 工具函数
│   ├── fileHelper.js
│   ├── helpers.js
│   └── response.js
├── data/            # 项目数据存储目录（自动创建）
├── temp/            # 临时文件存储目录
├── server.js        # 服务器入口
└── package.json
```

## 安装和运行

### 1. 安装依赖

```bash
cd backend
npm install
```

### 2. 配置环境变量

从项目根目录的 [`env.example.txt`](../env.example.txt) 复制后端相关变量到 `backend/.env`。完整说明见根目录 [`环境变量与密钥配置说明.md`](../环境变量与密钥配置说明.md)。

```env
PORT=3001
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
# 以及 CHAT_*、GEMINI_API_KEY、SEEDREAM_API_KEY、视频 Provider 密钥等，见 env.example.txt
```

### 3. 启动服务

开发模式（热重载）：
```bash
npm run dev
```

生产模式：
```bash
npm start
```

服务将在 `http://localhost:3001` 启动。

## API 接口文档

### 健康检查

- **GET** `/api/health` - 检查服务状态

### 项目管理

- **POST** `/api/projects` - 创建项目（上传剧本）
  - Body: `multipart/form-data`
    - `name`: 项目名称
    - `script`: 剧本文件（可选）

- **GET** `/api/projects` - 获取项目列表

- **GET** `/api/projects/:id` - 获取项目详情

- **DELETE** `/api/projects/:id` - 删除项目

### 剧本解析

- **POST** `/api/projects/:id/parse` - 解析剧本，提取角色/场景/道具

### 资产管理

- **GET** `/api/projects/:id/characters` - 获取角色列表
- **GET** `/api/projects/:id/scenes` - 获取场景列表
- **GET** `/api/projects/:id/items` - 获取道具列表

### 分镜管理

- **GET** `/api/storyboards?projectId=xxx` - 获取分镜列表
- **POST** `/api/storyboards` - 创建分镜
  - Body: `{ projectId, sequence, name, description }`
- **GET** `/api/storyboards/:id?projectId=xxx` - 获取分镜详情

### 定帧与生成

- **POST** `/api/frames` - 创建定帧
  - Body: `{ projectId, storyboardId, sequence, name, description }`

- **POST** `/api/frames/:id/generate-prompt` - 生成提示词（使用AI）
  - Body: `{ projectId, storyboardId, context? }`

- **POST** `/api/frames/:id/generate-image` - 生成图片（异步任务）
  - Body: `{ projectId, storyboardId, prompt, provider?, referenceImages?, aspectRatio?, resolution? }`
  - Response: `{ taskId, status: 'pending' }`

- **POST** `/api/frames/:id/generate-video` - 生成视频（异步任务）
  - Body: `{ projectId, storyboardId, prompt, sourceImage?, provider?, options? }`
  - Response: `{ taskId, status: 'pending' }`

### 图片生成任务

- **GET** `/api/image-gen/providers` - 获取可用的图片生成 Provider 列表
- **POST** `/api/image-gen` - 提交图片生成任务
- **GET** `/api/image-gen/:taskId` - 查询任务状态
- **DELETE** `/api/image-gen/:taskId` - 取消任务

### 视频生成任务

- **GET** `/api/video-gen/providers` - 获取可用的视频生成 Provider 列表
- **POST** `/api/video-gen` - 提交视频生成任务
- **GET** `/api/video-gen/:taskId` - 查询任务状态
- **DELETE** `/api/video-gen/:taskId` - 取消任务
- **GET** `/api/video-gen/frames/:storyboardId/images` - 获取分镜下所有定帧的图片列表
- **GET** `/api/video-gen/frames/:storyboardId/videos` - 获取分镜下所有定帧的视频列表

## 数据存储结构

项目数据按照以下结构存储在 `backend/data/` 目录下：

```
data/
└── {projectId}/
    ├── project.json
    ├── 01_剧本原件/
    │   ├── 剧本内容.docx
    │   └── 剧本全量解析.json
    ├── 02_角色资产/
    │   └── {角色名}/
    │       ├── 角色设定.json
    │       └── img/
    ├── 03_场景资产/
    │   └── 场景_{场景名}/
    │       ├── 场景设定.json
    │       └── img/
    ├── 04_物品资产/
    │   └── 道具_{道具名}/
    │       ├── 道具说明.json
    │       └── img/
    └── 05_分镜任务/
        └── {序号}_{分镜名}/
            ├── 分镜描述.json
            └── 定帧图库/
                └── 定帧_{序号}_{名称}/
                    ├── 画面.json
                    ├── 画面.jpg
                    └── 衍生视频/
                        ├── 视频_01.json
                        └── 视频_01.mp4
```

## 静态文件访问

生成的图片和视频可以通过以下 URL 访问：

- 图片: `http://localhost:3001/api/data/{projectId}/{相对路径}`
- 视频: `http://localhost:3001/api/data/{projectId}/{相对路径}`

## 响应格式

所有 API 响应遵循统一格式：

**成功响应：**
```json
{
  "success": true,
  "message": "操作成功",
  "data": { ... }
}
```

**错误响应：**
```json
{
  "success": false,
  "message": "错误信息",
  "error": { ... }
}
```

## 开发说明

- 使用 ES Modules 语法
- 所有异步操作使用 async/await
- 错误处理通过中间件统一处理
- 文件操作使用 Promise-based API

## 注意事项

1. `data/` 目录会在首次运行时自动创建
2. `temp/` 目录用于存储生成任务的临时文件
3. 上传的文件会先保存到临时目录，然后移动到项目目录
4. 生成服务使用异步任务队列处理，需要通过 taskId 轮询查询结果

