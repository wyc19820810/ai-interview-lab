# AI 模拟面试与能力提升平台

> 当前版本：0.3.5

## 项目简介

AI 模拟面试与能力提升平台（面衡·InterGauge）面向计算机相关专业学生，围绕 **Web 前端工程师** 和 **Python 算法工程师** 两个岗位，结合岗位题库、本地知识库与 DeepSeek 大模型，提供文字/语音模拟面试、简历解析、五维评估、个性化提升方案、参考题库、面试记录、收藏题和笔记等功能。

用户登录后可上传或录入简历，选择岗位、难度和面试模式，与 AI 面试官进行多轮对话；面试结束后可查看按岗位权重计算的五维报告和提升建议。面试问答、报告、收藏题、个人笔记等数据保存在 MySQL，便于长期复盘；排行榜按各账号历史最佳面试成绩实时计算。

## 主要功能

- **岗位化题库与轻量 RAG**：内置 Web 前端 208 题、Python 110 题、共享脑洞 520 题（共 838 题），覆盖技术知识、项目经历、场景题、行为题四类；出题、追问和报告会按当前岗位、对话、简历摘要及脑洞模式检索 Markdown 知识块与三份题库的题目/答案/评分标准，经 BM25 排序后只注入有限参考片段。
- **文字与语音面试**：语音面试的面试官问题优先由服务端微软 Edge 在线神经语音合成，默认使用自然男声“云扬”（英文为男声 Andrew），并以 MP3 播放；网络或合成服务不可用时自动回退到浏览器语音。支持语音识别、压力面、全英文面试、单题限时与可视化读条；语音作答时可点击“结束回答”提前提交当前转写内容，无需等待倒计时或静音判定。
- **简历与个性化提问**：支持图片、Word、PDF 简历解析与离线 OCR，也支持手动录入和修改。
- **评估与复盘**：五维评分报告、同岗位历史面试对比、个性化提升方案、参考题库、面试记录、收藏题、个人笔记和排行榜。笔记按账号加密隔离地保存在云端，支持富文本和关联面试/题目；旧的本地笔记会在登录后合并上传。排行榜取每个账号的最高成绩，同分时更早完成的一场优先。
- **数据持久化与导出**：账号、简历、面试记录、报告、收藏题和云端笔记保存在 MySQL；面试记录、收藏题、报告和方案支持导出 PDF。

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
| 语音 | 微软 Edge 在线神经语音 TTS（@andresaya/edge-tts，服务端合成）；浏览器 Web Speech API（SpeechRecognition 识别及 TTS 回退） |
| 简历解析 | pdf-parse、mammoth、word-extractor、tesseract.js（离线 OCR） |
| 本地知识库 | 岗位 Markdown 分块 + 三份题库规范化 JSON + BM25 / 中文二元组检索（轻量 RAG） |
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
├── launcher/                     # 启动器源码、图标与构建脚本
├── AI模拟面试启动器.exe          # Windows 一键启动程序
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
- 面试官语音合成需服务器可访问微软 Edge 在线语音服务；若暂时不可用，会自动回退到浏览器内置的朗读语音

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

    如需调整面试官音色，可在 `.env.local` 中选填 `TTS_VOICE_ZH` 和 `TTS_VOICE_EN`（合法的微软神经语音名称），不填时默认分别使用男声 `zh-CN-YunyangNeural` 和 `en-US-AndrewNeural`。完整示例见 `.env.example`。

3. 确保 MySQL 服务已启动。`npm run db:init` 会尝试自动创建数据库和数据表；若数据库账号没有建库权限，可先手动创建 `ai_interview` 数据库（字符集 `utf8mb4`）。

4. 初始化数据库并导入题库：

   ```bash
   npm run db:init
   npm run db:seed-questions
   ```

   从旧版本升级时请重新执行一次 `npm run db:init`，它会幂等检查并补建云端笔记所需的 `interview_notes` 表（见 `backend/sql/005_cloud_notes.sql`）；不会清空已有账号和面试记录。登录后，浏览器中旧的本地笔记会合并上传到当前账号。

5. 启动开发服务器：

   ```bash
   npm run dev
   ```

   浏览器访问 `http://localhost:3000`。

生产环境可执行 `npm run build` 后运行 `npm run start`。本地通过 HTTP 使用 `npm run start` 时，如遇到登录态无法保持，可在 `.env.local` 中设置 `COOKIE_SECURE=false`。

### 已实现的验证脚本

```bash
npm run test:rag             # 838 题入库、清洗、岗位隔离与 RAG 检索/注入
```

启动网站并连接到与 `DATABASE_URL` 相同的 MySQL 后，可运行真实注册、云端笔记隔离和排行榜端到端测试：

```powershell
$env:BASE_URL = "http://127.0.0.1:3000"
npm run test:cloud
```

`test:cloud` 会创建带时间戳的临时账号进行测试，并在结束后清理其账号、会话、笔记等关联数据；不要指向生产数据。旧版 `npm run test-role-bank` 仍可用于岗位配置、候选题配额与知识库回归，需先导入题库。

### 使用启动器一键运行（Windows）

项目根目录提供 `AI模拟面试启动器.exe`，适合希望自动完成环境准备的情况。程序使用水印图标，并通过系统托盘在后台运行。

1. 双击项目根目录中的 `AI模拟面试启动器.exe`。
2. 首次运行或配置不完整时，会弹出配置窗口：填写 DeepSeek API Key 和 MySQL 密码，点击「确认并启动」。程序会从 `.env.example` 读取用户名、主机、端口和数据库名，将密码进行 URL 编码后写入 `.env.local`（不会把真实密钥写入 `.env.example`），随后自动执行 `npm install`、`npm run db:init`、`npm run db:seed-questions` 和 `npm run dev`。
3. 网站就绪后会自动在浏览器打开 `http://localhost:3000`（也可以手动访问）。首次启动需要等待依赖安装、数据库初始化和题库导入完成。
4. 后续再次运行时会先检查 Node 依赖、数据库、表结构和题库；已完成的步骤会自动跳过，不会再次弹出配置窗口，也不会重复执行 `npm install` 和 `npm run db:init`，而是直接运行网站。
5. 网站运行期间，点击窗口右上角叉号会最小化到系统托盘，网站继续运行；点击托盘图标可重新打开窗口。窗口底部和托盘菜单中的「结束运行」用于结束网站和启动器。网站未运行时点击叉号直接退出程序，不会留在后台。
6. 如果 MySQL 配置不是 `.env.example` 中的 `root@127.0.0.1:3306/ai_interview`，请先编辑 `.env.example` 中的对应值再使用启动器；如果 3000 端口被占用，请先关闭占用端口的程序。也可以忽略启动器，按上面的手动步骤运行。

## 提交材料及仓库路径

> 以下为赛题第六章第 1 至 3 项材料在仓库中的具体路径，路径均相对于代码仓库根目录。

1. **项目源代码**：仓库根目录 `./`。其中 `app/` 为 Next.js 页面与 API 路由，`frontend/` 为界面组件、Hooks、页面与样式，`backend/` 为业务处理、知识库检索、数据库脚本及测试脚本，`shared/` 为前后端共享配置、校验与工具，`public/` 为品牌与面试官头像资源，`launcher/` 为 Windows 启动器源码；应用入口、构建配置和依赖清单位于仓库根目录。
2. **本地知识库资料**：`backend/data/knowledge-base/`，包含 `README.md`、`web-frontend.md`、`python-algorithm.md`、`shared-behavior.md`。配套的本地题库数据位于 `backend/data/question-banks/`，包含 `README.md`、`frontend.json`、`python.json`、`brainteaser.json`。
3. **工程开发过程文档及相关材料**：
