# AI 模拟面试与能力提升平台

> 当前版本：0.3.1

## 项目简介

AI 模拟面试与能力提升平台（面衡·InterGauge）面向计算机相关专业学生，围绕 **Web 前端工程师** 和 **Python 算法工程师** 两个岗位，结合岗位题库、本地知识库与 DeepSeek 大模型，提供文字/语音模拟面试、简历解析、五维评估、个性化提升方案、参考题库、面试记录、收藏题和笔记等功能。

用户登录后可上传或录入简历，选择岗位、难度和面试模式，与 AI 面试官进行多轮对话；面试结束后可查看按岗位权重计算的五维报告和提升建议。面试问答、报告、收藏题等数据保存在 MySQL，便于长期复盘。

## 主要功能

- **岗位化题库与本地知识库**：内置 Web 前端 208 题、Python 110 题、共享脑洞 520 题（共 838 题），覆盖技术知识、项目经历、场景题、行为题四类；面试和报告会检索本地知识库作为参考。
- **文字与语音面试**：支持浏览器语音朗读/识别、压力面、全英文面试、单题限时与可视化读条。
- **简历与个性化提问**：支持图片、Word、PDF 简历解析与离线 OCR，也支持手动录入和修改。
- **评估与复盘**：五维评分报告、同岗位历史面试对比、个性化提升方案、参考题库、面试记录、收藏题、笔记和排行榜。
- **数据持久化与导出**：账号、简历、面试记录、报告、收藏题保存在 MySQL；面试记录、收藏题、报告和方案支持导出 PDF。

## 技术栈

| 分类 | 技术 |
| --- | --- |
| 框架 | Next.js 16.5.1（App Router）、React 19 |
| 样式 | Tailwind CSS 4 |
| 大模型 | DeepSeek Chat |
| 数据库 | MySQL 8+、mysql2 |
| 认证 | bcryptjs 密码哈希、服务端会话、httpOnly Cookie |
| 图表 | Recharts |
| 富文本 | react-quill-new |
| 语音 | 浏览器 Web Speech API（SpeechSynthesis / SpeechRecognition） |
| 简历解析 | pdf-parse、mammoth、word-extractor、tesseract.js（离线 OCR） |
| 本地知识库 | 岗位 Markdown 分块 + 关键词检索（轻量 RAG） |
| PDF 导出 | html2canvas-pro + jsPDF |

## 目录结构

以下结构以代码仓库根目录为根：

```text
ai-interview-lab/
├── app/                          # Next.js App Router 页面与 API 路由
├── frontend/
│   ├── components/               # 面试、报告、题库、笔记等界面组件
│   ├── hooks/                    # 语音、收藏题等 Hook
│   ├── lib/                      # 前端请求、导出、笔记与面试记录工具
│   ├── pages/                    # HomePage 主流程
│   └── styles/                   # 全局样式
├── backend/
│   ├── handlers/                 # 认证、简历、面试、报告、方案、收藏题等处理
│   ├── lib/                      # 数据库、DeepSeek、知识库检索、题库、简历解析
│   ├── scripts/                  # 数据库初始化、题库导入和测试脚本
│   ├── sql/                      # MySQL 建表脚本
│   ├── data/
│   │   ├── knowledge-base/       # 本地知识库 Markdown
│   │   └── question-banks/       # 岗位题库 JSON
│   ├── ocr-data/                 # OCR 语言数据
│   └── uploads/                  # 运行时上传目录（已忽略）
├── shared/                       # 前后端共享的岗位配置、校验与工具
├── public/                       # 品牌与面试官头像资源
├── .env.example                  # 环境变量模板
├── next.config.mjs
└── package.json
```

## 基本运行方法

### 环境要求

- Node.js 22 LTS 或更新版本
- MySQL 8 或更高版本，字符集使用 `utf8mb4`
- 可用的 DeepSeek API Key
- 语音面试建议使用 Chrome 或 Edge 浏览器

### 启动步骤

1. 安装依赖：

   ```bash
   npm install
   ```

2. 复制 `.env.example` 为 `.env.local`，填写真实配置：

   ```env
   DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxx
   DATABASE_URL=mysql://root:your_password@127.0.0.1:3306/ai_interview
   ```

   请不要将 `.env.local` 提交到仓库。

3. 确保 MySQL 服务已启动。`npm run db:init` 会尝试自动创建数据库和数据表；若数据库账号没有建库权限，可先手动创建 `ai_interview` 数据库（字符集 `utf8mb4`）。

4. 初始化数据库并导入题库：

   ```bash
   npm run db:init
   npm run db:seed-questions
   ```

5. 启动开发服务器：

   ```bash
   npm run dev
   ```

   浏览器访问 `http://localhost:3000`。

生产环境可执行 `npm run build` 后运行 `npm run start`。本地通过 HTTP 使用 `npm run start` 时，如遇到登录态无法保持，可在 `.env.local` 中设置 `COOKIE_SECURE=false`。

## 材料路径

> 以下路径均相对于代码仓库根目录。

1. **项目源代码**：`./`（主要目录：`app/`、`frontend/`、`backend/`、`shared/`、`public/`）
2. **本地知识库资料**：`backend/data/knowledge-base/`（含 `README.md`、`web-frontend.md`、`python-algorithm.md`、`shared-behavior.md`；配套题库 JSON 位于 `backend/data/question-banks/`）
3. **工程开发过程文档及相关材料**：
