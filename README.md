# AI 模拟面试与能力提升平台

> 项目代号：面衡·InterGauge  
> 当前版本：v0.3.5

## 项目简介

面向计算机相关专业学生的 Web 端 AI 模拟面试平台，围绕 **Web 前端工程师** 和 **Python 算法工程师** 两个岗位，结合本地题库、知识库与 DeepSeek 大模型，提供简历准备、文字/语音多轮面试、五维评估、同岗位历史对比、个性化提升方案、参考题库、云笔记、排行榜和管理中心等功能。

## 提交材料索引

以下路径均相对于仓库根目录：

| 提交材料 | 仓库中的具体路径 |
| --- | --- |
| 1. 项目源代码 | `./`（主要代码位于 `app/`、`frontend/`、`backend/`、`shared/`、`public/`、`launcher/`） |
| 2. 本地知识库资料 | `backend/data/knowledge-base/`（本地 Markdown 知识库）；配套题库位于 `backend/data/question-banks/`（前端、Python、共享脑洞三份 JSON） |
| 3. 工程开发过程文档及相关材料 | `docs/`：`docs/需求分析.docx`、`docs/方案设计.docx`、`docs/开发测试与迭代记录.docx` |

## 主要功能

- **岗位化题库与轻量 RAG**：内置 Web 前端 208 题、Python 110 题、共享脑洞 275 题（共 593 题）。岗位题按岗位、难度和题目类型筛选；脑洞题库已剔除岗位技术题（算法、Python、机器学习、工程系统、浏览器、JavaScript、CSS、框架工程化、性能体验共 9 类 245 题），仅保留开放假设脑洞、AI 冲击与行业、职业与成长、伦理与哲学、协作与沟通、反直觉脑洞、时事热点、临场反应与压力面试 8 类非技术题。结合本地 Markdown 知识库进行检索，只把有限参考片段注入模型上下文。
- **文字与语音面试**：支持多轮追问、压力面、脑洞题节奏（可设置每 1～5 道岗位题后穿插 1 道脑洞题，脑洞题从精简后的共享脑洞题库抽取）、全英文面试、单题限时、暂停/继续、随手记和提前结束回答；面试官语音优先使用服务端 Edge TTS，失败时回退浏览器语音。
- **简历准备**：支持图片、Word、PDF 上传解析与离线 OCR，也支持手动编辑和 AI 生成简历。
- **评估与复盘**：生成五维评分报告（专业知识水平、专业技能经验、语言表达与沟通、逻辑思维、岗位适配度），支持同岗位历史对比、按需生成提升方案、面试记录、收藏题和 PDF 导出。
- **云端数据与排行榜**：账号、简历、面试记录、报告、收藏题、云笔记保存在 MySQL；排行榜按账号历史最佳成绩展示，管理员可维护榜单展示成绩。
- **管理中心与个人中心**：管理员可查看用户统计并维护参考题库、排行榜；用户可维护个人资料、修改密码和默认面试偏好。

## 技术栈

| 分类 | 技术 |
| --- | --- |
| 框架 | Next.js 16.5.1（App Router）、React 19 |
| 样式 | Tailwind CSS 4 |
| 大模型 | DeepSeek Chat API |
| 数据库 | MySQL 8+、mysql2 |
| 认证 | bcryptjs 密码哈希、服务端会话、httpOnly Cookie |
| 语音 | @andresaya/edge-tts（服务端 TTS）、浏览器 Web Speech API（语音识别与朗读回退） |
| 简历解析 | pdf-parse、mammoth、word-extractor、tesseract.js（离线 OCR） |
| 富文本 / 图表 / 导出 | react-quill-new、Recharts、html2canvas-pro + jsPDF |
| 本地知识库 | Markdown 分块 + 三份题库 JSON + BM25 / 中文二元组检索（轻量 RAG） |

## 目录结构

```text
.
├── app/                      # Next.js App Router 页面与 API 路由
├── frontend/                 # 前端界面与交互
│   ├── components/           # 面试、报告、题库、笔记、管理中心等组件
│   ├── hooks/                # 请求、语音、收藏题等 Hook
│   ├── lib/                  # 前端 API 封装、PDF 导出、笔记工具
│   ├── pages/                # HomePage 主流程
│   └── styles/               # 全局样式
├── backend/                  # 后端业务逻辑
│   ├── handlers/             # 各 API 业务处理（auth、chat、report、notes、admin 等）
│   ├── lib/                  # 数据库、DeepSeek、知识检索、简历解析、TTS
│   ├── scripts/              # 初始化、导题、测试脚本
│   ├── sql/                  # 001～007 MySQL 建表与迁移脚本
│   ├── data/
│   │   ├── knowledge-base/   # 本地知识库 Markdown
│   │   └── question-banks/   # 岗位题库与共享脑洞题库 JSON
│   ├── ocr-data/             # OCR 语言数据
│   └── uploads/              # 运行时上传文件（Git 忽略）
├── shared/                   # 前后端共享的配置、校验与工具
├── public/                   # 品牌、背景、面试官头像等静态资源
├── docs/                     # 需求分析、方案设计、开发测试与迭代记录
├── launcher/                 # Windows 启动器源码与构建脚本
├── AI模拟面试启动器.exe
├── .env.example              # 环境变量模板
├── package.json
└── README.md
```

`.next/`、`node_modules/` 为构建或依赖生成目录，不纳入版本管理。

## 基本运行方法

### 环境要求

- Node.js 20.9 或更高版本（推荐 Node.js 22 LTS）
- MySQL 8 或更高版本，字符集 `utf8mb4`
- 可用的 DeepSeek API Key
- Chrome 或 Edge 浏览器
- 面试官语音合成需服务器可访问微软 Edge 在线语音；不可用时自动回退浏览器语音

### 启动步骤

1. 安装依赖：

   ```bash
   npm install
   ```

2. 复制环境变量模板并填写真实配置：

   ```bash
   cp .env.example .env.local
   ```

   Windows 也可使用 `copy .env.example .env.local`。在 `.env.local` 中至少填写：

   ```env
   DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxx
   DATABASE_URL=mysql://root:your_password@127.0.0.1:3306/ai_interview
   ```

   可选配置：`TTS_VOICE_ZH`、`TTS_VOICE_EN`（面试官音色）以及本地 HTTP 部署时的 `COOKIE_SECURE=false`。完整说明见 `.env.example`。请勿提交 `.env.local`。

3. 启动 MySQL，初始化数据库并导入题库：

   ```bash
   npm run db:init
   npm run db:seed-questions
   ```

   `db:init` 可重复执行，会幂等建库建表、补建新增字段并初始化默认账号；从旧版本升级时也需执行一次。若数据库账号没有建库权限，可先手动创建 `ai_interview` 数据库。`db:seed-questions` 同样可重复执行，会按题库 JSON 同步种子题并删除已剔除的非自定义题目（保留后台新增的自定义题）；修改题库 JSON 后需重新执行一次使数据库同步。

4. 启动开发服务器：

   ```bash
   npm run dev
   ```

   浏览器访问 `http://localhost:3000`。

生产环境执行 `npm run build` 后运行 `npm run start`。本地 HTTP 使用 `npm run start` 时若登录态无法保持，可在 `.env.local` 中设置 `COOKIE_SECURE=false`。

### 默认账号

| 身份 | 用户名 | 密码 |
| --- | --- | --- |
| 管理员 | `sysadmin` | `Admin@123456` |
| 普通用户 | `admin` | `123456` |

以上账号仅用于本地开发和演示；`npm run db:init` 每次执行都会写入或恢复这两个账号。需要额外管理员时，可执行：

```bash
npm run db:admin -- --username 你的管理员名 --password '你的新密码'
```

### 一键启动（Windows）

双击项目根目录的 `AI模拟面试启动器.exe`，按提示填写 DeepSeek API Key 和 MySQL 密码，程序会自动完成依赖安装、数据库初始化、题库导入并启动网站。启动器自检会比较数据库题库数量与本地题库 JSON 是否一致，题库更新后数量不符时会自动重新执行题库导入。启动器以 `.env.example` 中的数据库连接为默认配置；如 MySQL 地址或端口不同，请先在该文件中调整，或按手动步骤运行。若 3000 端口被占用，请先释放端口。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发服务器 |
| `npm run build` / `npm run start` | 生产环境构建与启动 |
| `npm run db:init` | 幂等建库建表、初始化默认账号与数据迁移 |
| `npm run db:seed-questions` | 同步 593 道本地题库并清理已移除的非自定义种子题 |
| `npm run db:admin -- --username <name> --password <password>` | 创建或重置额外管理员 |
| `npm run test:*` | 运行对应回归测试脚本 |

## 测试脚本

```bash
npm run test:auth
npm run test:history
npm run test:favorites
npm run test:question-bank
npm run test:role-bank
npm run test:rag
npm run test:resume
npm run test:cloud
```

`test:cloud` 需先启动服务并连接同一 MySQL，运行时可通过环境变量 `BASE_URL` 指定服务地址（默认 `http://127.0.0.1:3000`）；该脚本会创建临时账号并在结束后清理，请勿指向生产数据。
