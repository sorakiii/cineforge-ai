# 剧本到视频生成系统 - 前端

基于 React + Vite 的前端应用，用于剧本上传、解析、分镜管理和 AI 生成视频。

## 技术栈

- **React 18** - UI 框架
- **Vite 6** - 构建工具
- **TanStack React Query 5** - 服务端状态管理
- **React Router DOM 7** - 路由管理
- **Tailwind CSS 3** - 样式框架
- **shadcn/ui** - UI 组件库
- **Framer Motion** - 动画库
- **Lucide React** - 图标库

## 开发

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 预览生产构建
npm run preview
```

## 项目结构

```
frontend/
├── src/
│   ├── api/              # API 服务层
│   ├── components/        # 组件
│   │   ├── ui/          # shadcn/ui 组件
│   │   └── common/       # 通用组件
│   ├── hooks/            # React Query hooks
│   ├── pages/            # 页面组件
│   ├── lib/              # 工具库
│   └── App.jsx           # 根组件
└── package.json
```

## 功能

- ✅ 项目管理（创建、删除、列表）
- ✅ 剧本上传和解析
- ✅ 资产浏览（角色、场景、道具）
- ✅ 分镜管理
- ✅ 定帧创建和管理
- ✅ AI 生成（提示词、图片、视频）
- ✅ 暗色模式支持
- ✅ 响应式设计

## 后端 API

确保后端服务运行在 `http://localhost:3001`

