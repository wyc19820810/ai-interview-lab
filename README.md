# AI 模拟面试与能力提升平台

一个基于 Next.js 的 AI 模拟面试 Web 应用。用户可以选择目标岗位、配置面试难度与模式，与 AI 面试官进行文字或语音对话，面试结束后获得多维评分报告、个性化提升方案，并可使用星标笔记和本地排行榜。

当前版本已经接入 MySQL 数据层和真实登录鉴权：账号、密码哈希与登录会话保存在 MySQL 中，通过 httpOnly Cookie 维持会话；未登录时无法调用面试官对话、评分报告和提升方案接口。

## 功能特性

- **真实账号体系**：支持注册、登录、退出和刷新后恢复登录状态。
- **岗位选择**：支持 Web 前端工程师、Python 数据工程师两个岗位。
- **面试配置**：可选择低/中/高难度，开启压力面或脑洞题模式。
- **文字面试**：以聊天形式与 AI 面试官多轮对话。
- **语音面试**：使用浏览器 Web Speech API 实现面试官朗读与语音回答识别。
- **限时答题**：包含整场面试总倒计时、单题回答倒计时和文字字数限制。
- **智能追问**：AI 根据岗位、难度、模式和候选人回答动态提问与追问。
- **压力面模式**：更严厉的面试语气、暗黑风格界面和多位面试官头像。
- **面试报告**：生成专业知识、专业技能经验、语言表达与沟通、逻辑思维、岗位适配度五个维度的评分及综合得分。
- **个性化提升方案**：根据完整面试记录生成薄弱点分析和学习建议。
- **星标笔记**：面试中可标记题目并记录心得，在富文本笔记页统一编辑。
- **本地排行榜**：按综合得分排序展示历史面试成绩。
- **本地持久化**：笔记和排行榜数据保存在浏览器 localStorage。

## 技术栈

- **框架**：Next.js（App Router）
- **UI**：React、Tailwind CSS 4
- **AI 模型**：DeepSeek Chat
- **数据库**：MySQL 8（utf8mb4）+ mysql2
- **认证**：bcryptjs 密码哈希 + 服务端会话 + httpOnly Cookie
- **图表**：Recharts 雷达图
- **富文本编辑器**：react-quill-new
- **语音能力**：浏览器 Web Speech API（SpeechSynthesis + SpeechRecognition）

## 运行要求

- 建议使用较新的 Node.js LTS 版本（`db:init` 使用 Node 的 `--env-file` 参数）。
- 需要 MySQL 8 或更高版本，数据库字符集使用 `utf8mb4`。
- 需要可用的 DeepSeek API Key。
- 语音面试建议使用 Chrome 或 Edge 浏览器，并允许麦克风权限。

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 准备 MySQL 数据库

确保本机 MySQL 服务已经启动。`npm run db:init` 会尝试自动创建数据库和表；如果使用的 MySQL 账号没有建库权限，可以先用管理员账号手动创建：

```sql
CREATE DATABASE ai_interview CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 3. 配置环境变量

必须将 `.env.example` 复制为 `.env.local`，只在 `.env.local` 中填写真实配置；只修改 `.env.example` 不会生效，也不要把真实 API Key 或数据库密码提交到仓库：

```env
DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxx
DATABASE_URL=mysql://root:your_password@127.0.0.1:3306/ai_interview
```

- `DEEPSEEK_API_KEY` 仅在服务端接口中使用，不会暴露到浏览器端。
- `DATABASE_URL` 中如果密码包含 `@`、`:`、`/`、`#` 等特殊字符，需要先做 URL 编码。
- 较新的 mysql2 默认禁止在非 TLS 连接上向 MySQL 索取 RSA 公钥。本机 MySQL（`localhost`、`127.0.0.1`、`::1`）已默认兼容 `caching_sha2_password`；连接远程非 TLS 数据库时，如确需开启，可在 `.env.local` 中设置 `MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL=true`（仅限可信网络）。
- 本地使用 `npm run start` 走 HTTP 访问时，如果登录后状态没有保持，请在 `.env.local` 中临时设置 `COOKIE_SECURE=false`；通过 HTTPS 部署时应删除该项或设为 `true`。

### 4. 初始化数据库

```bash
npm run db:init
```

该命令会依次执行 `backend/sql/*.sql`，创建 `users`、`auth_sessions`，并为后续简历功能预留 `resumes` 表。

### 5. 启动开发服务

```bash
npm run dev
```

打开浏览器访问 [http://localhost:3000](http://localhost:3000)。

### 6. 生产构建

```bash
npm run build
npm run start
```

## 可用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 构建生产版本 |
| `npm run start` | 启动生产服务器 |
| `npm run db:init` | 读取 `.env.local` 并在 MySQL 中创建数据库、表结构 |
| `npm run db:seed-test` | 读取 `.env.local`，创建或重置本地演示测试账号 `testuser` |
| `npm run test:auth` | 对已启动的服务执行登录/鉴权冒烟测试（默认 `http://127.0.0.1:3000`，可用 `BASE_URL` 覆盖；会清理本次创建的用户） |

### 验证鉴权接口

先启动开发或生产服务，再在另一个终端运行：

```bash
npm run test:auth
```

脚本会验证未登录拦截、注册、登录、Cookie 属性、`/api/auth/me`、退出登录和会话失效等关键路径。已登录的 `/api/chat` 测试使用非法岗位触发业务校验，不会调用模型服务。脚本会在数据库中创建随机测试账号，结束后尝试通过 `DATABASE_URL` 删除该账号；建议连接独立的测试数据库运行。如需测试不同端口，可设置 `BASE_URL`，例如 PowerShell：`$env:BASE_URL="http://127.0.0.1:3100"; npm run test:auth`。

### 本地演示测试账号（仅限本地验证）

如果只是想在本地直接登录体验，而不经过注册，请先配置 `.env.local` 并执行 `npm run db:init`，然后运行：

```bash
npm run db:seed-test
```

该命令会在当前数据库中创建或重置固定测试账号：

| 登录昵称 | 密码 |
| --- | --- |
| `testuser` | `TestPass123!` |
| `admin` | `123456` |

- 这个账号只用于本地开发和演示，部署到公开环境前应删除或修改密码。
- 如果登录时提示“昵称或密码错误”，请确认已运行 `npm run db:seed-test`，并且 `.env.local` 中的 `DATABASE_URL` 与初始化时指向同一个数据库。
- `npm run test:auth` 每次会随机生成一个新昵称，不使用这里的固定账号。

## 使用流程

1. **首页**：点击“开始”，或直接选择岗位进入。
2. **登录/注册**：输入昵称和密码，服务端校验后创建真实账号并自动登录。勾选“记住我”时会保持 30 天登录，否则会话默认有效 1 天。
3. **选择岗位**：选择 Web 前端工程师或 Python 数据工程师；登录后页面顶部会显示当前昵称和“退出登录”入口。
4. **配置面试**：设置难度、压力面、脑洞题。
5. **进入面试间**：
   - 可选择“静音模式（文字）”进行文字对话；
   - 或选择“仿真模式（语音）”进行语音面试；
   - 可点击 AI 回答旁的星标按钮记录心得；
   - 达到轮数、总时长耗尽或手动点击后可结束面试。
6. **查看结果**：查看评估报告或个性化提升方案。
7. **后续操作**：查看排行榜、再来一次，或进入笔记模式。

## 面试规则

| 项目 | 规则 |
| --- | --- |
| 面试总时长 | 20 分钟（1200 秒） |
| 最大回答轮数 | 5 轮 |
| 单题语音回答限时 | 低 60 秒 / 中 120 秒 / 高 180 秒 |
| 单题文字字数限制 | 低 100 字 / 中 200 字 / 高 300 字 |
| 面试岗位 | Web 前端工程师、Python 数据工程师 |
| 面试难度 | 低、中、高 |
| 语音静音自动提交 | 检测到停顿约 3 秒后提交当前识别内容 |

## 项目结构

项目仍由 Next.js 单进程运行。`app/` 只保留路由入口；页面与浏览器端代码在 `frontend/`，服务端处理与数据访问在 `backend/`，前后端共享的配置与校验在 `shared/`。

```text
ai-interview-lab-main/
├── app/
│   ├── layout.js                  # 根布局（Next.js 入口）
│   ├── page.js                    # 首页路由入口，转发到 frontend/pages/HomePage.js
│   ├── api/
│   │   ├── auth/
│   │   │   ├── register/route.js  # 注册入口（转发到 backend/handlers/auth/register.js）
│   │   │   ├── login/route.js     # 登录入口（转发到 backend/handlers/auth/login.js）
│   │   │   ├── logout/route.js    # 退出入口（转发到 backend/handlers/auth/logout.js）
│   │   │   └── me/route.js        # 当前用户入口（转发到 backend/handlers/auth/me.js）
│   │   ├── chat/route.js          # 对话入口（转发到 backend/handlers/chat.js）
│   │   ├── plan/route.js          # 提升方案入口（转发到 backend/handlers/plan.js）
│   │   └── report/route.js        # 报告入口（转发到 backend/handlers/report.js）
├── frontend/
│   ├── pages/
│   │   └── HomePage.js            # 主流程、登录恢复与状态管理
│   ├── components/
│   │   ├── WelcomeStep.js         # 首页欢迎页
│   │   ├── LoginStep.js           # 真实登录/注册页
│   │   ├── PositionStep.js        # 岗位选择页与账号入口
│   │   ├── ConfigStep.js          # 面试配置页
│   │   ├── InterviewStep.js       # 面试间
│   │   ├── InterviewerAvatar.js   # 面试官头像
│   │   ├── ReportLandingStep.js   # 面试结束页
│   │   ├── ReportStep.js          # 报告/方案切换页
│   │   ├── ReportView.js          # 报告雷达图和评分展示
│   │   ├── NextActionsStep.js     # 面试后操作页
│   │   ├── NotesStep.js           # 笔记页
│   │   ├── RichTextEditor.js      # 富文本编辑器封装
│   │   └── LeaderboardStep.js     # 排行榜页
│   ├── hooks/
│   │   └── useSpeech.js           # 语音朗读与语音识别 Hook
│   ├── lib/
│   │   ├── api-client.js          # 客户端 JSON 请求（超时、非 JSON 响应处理）
│   │   ├── interview-api.js       # 面试对话/报告/提升方案请求
│   │   ├── notes.js               # 笔记 HTML 生成与 DOM 定位更新
│   │   └── storage-keys.js        # localStorage 键名
│   └── styles/
│       └── globals.css            # 全局与自定义样式
├── backend/
│   ├── handlers/
│   │   ├── auth/
│   │   │   ├── register.js        # 注册并创建会话
│   │   │   ├── login.js           # 登录并创建会话
│   │   │   ├── logout.js          # 销毁会话并清除 Cookie
│   │   │   └── me.js              # 获取当前登录用户
│   │   ├── chat.js                # 面试官对话处理
│   │   ├── plan.js                # 个性化提升方案处理
│   │   └── report.js              # 面试评分报告处理
│   ├── lib/
│   │   ├── auth.js                # 会话与 Cookie 工具
│   │   ├── database-url.cjs       # DATABASE_URL 解析（连接与脚本共用）
│   │   ├── db.js                  # MySQL 连接池
│   │   ├── deepseek.js            # DeepSeek 请求封装（超时与统一错误）
│   │   └── messages.js            # 对话消息校验与上限控制
│   ├── scripts/
│   │   ├── init-db.js             # 数据库初始化脚本
│   │   ├── seed-test-user.mjs     # 创建/重置本地演示测试账号
│   │   └── test-auth.mjs          # 登录鉴权冒烟测试（需服务已启动）
│   └── sql/
│       └── 001_init.sql           # 用户、会话与简历预留表结构
├── shared/
│   ├── credentials.js             # 昵称/密码校验（含 bcrypt 72 字节限制）
│   └── interview-config.js        # 岗位、难度、轮数、时长与评分维度
├── AGENTS.md
├── .env.example
├── package.json
├── package-lock.json
├── postcss.config.mjs
└── README.md
```

## 数据库设计

| 表 | 作用 | 关键字段 |
| --- | --- | --- |
| `users` | 用户账号 | `username` 唯一、`password_hash`、创建/更新时间 |
| `auth_sessions` | 服务端登录会话 | `user_id`、`token_hash` 唯一、`expires_at` |
| `resumes` | 下一步简历功能预留 | 用户、文件名、私有存储路径、解析文本、当前简历标记 |

- 密码使用 bcrypt（cost 10）哈希后保存，数据库不保存明文密码。
- 会话使用 32 字节随机令牌；数据库只保存令牌的 SHA-256 摘要。
- 会话默认有效期 1 天，勾选“记住我”后有效期 30 天。
- `auth_sessions.expires_at` 过期后，查询当前用户会返回未登录。

## API 说明

所有业务接口均返回 JSON。未登录访问受保护接口会返回 HTTP `401`。

### 认证接口

#### `POST /api/auth/register`

请求体：

```json
{
  "nickname": "面试练习生",
  "password": "至少6位密码",
  "remember": true
}
```

成功返回 `201`：

```json
{
  "user": {
    "id": 1,
    "nickname": "面试练习生"
  }
}
```

昵称长度为 2–20 个字符；密码至少 6 个字符且不超过 bcrypt 的 72 字节限制。昵称已存在时返回 `409`。

#### `POST /api/auth/login`

请求体与注册相同。昵称或密码错误时统一返回 `401` 和“昵称或密码错误。”。

#### `POST /api/auth/logout`

删除当前会话并清除 Cookie，返回 `200`。

#### `GET /api/auth/me`

返回当前登录用户；未登录返回 `401`。前端在页面加载时调用该接口恢复登录状态。

登录 Cookie 名为 `ai_interview_session`，具有 `httpOnly`、`SameSite=Lax`、`Path=/` 属性；生产环境默认使用 `Secure`。

### `POST /api/chat`（需登录）

根据面试配置和对话历史生成 AI 面试官回复。候选人昵称直接取自当前登录用户，不再接受请求体中的昵称。

请求示例：

```json
{
  "position": "Web前端工程师",
  "difficulty": "中",
  "stressMode": false,
  "brainTeaser": false,
  "messages": [
    { "role": "assistant", "content": "你好，请先做一个自我介绍。" }
  ]
}
```

响应示例：

```json
{
  "reply": "好的，接下来请说一下 React 中虚拟 DOM 的原理。"
}
```

### `POST /api/report`（需登录）

根据完整面试对话生成五维评分报告。

请求示例：

```json
{
  "position": "Web前端工程师",
  "messages": [
    { "role": "assistant", "content": "请介绍一下事件循环。" },
    { "role": "user", "content": "事件循环是浏览器处理异步任务的机制……" }
  ]
}
```

响应字段：

| 字段 | 说明 |
| --- | --- |
| `knowledge` | 专业知识水平，0–100 |
| `experience` | 专业技能经验，0–100 |
| `communication` | 语言表达与沟通，0–100 |
| `logic` | 逻辑思维，0–100 |
| `match` | 岗位适配度，0–100 |
| `totalScore` | 加权综合得分 |
| `feedback` | 详细改进建议 |

综合得分按以下比例计算：

- 专业知识水平：30%
- 专业技能经验：30%
- 语言表达与沟通：15%
- 逻辑思维：15%
- 岗位适配度：10%

### `POST /api/plan`（需登录）

根据岗位和完整面试对话生成个性化提升方案。

请求示例：

```json
{
  "position": "Python数据工程师",
  "messages": [
    { "role": "assistant", "content": "请说明 ETL 的基本流程。" },
    { "role": "user", "content": "先抽取数据，再做清洗转换，最后加载到目标库。" }
  ]
}
```

响应示例：

```json
{
  "plan": "## 本次面试暴露的薄弱点\n……"
}
```

## 数据存储说明

- 用户账号与会话保存在 MySQL 的 `users`、`auth_sessions` 表中。
- 面试对话、报告、提升方案、当前步骤仍保存在 React 内存状态中；刷新页面后会保持登录，但面试现场会回到岗位选择页，未完成的对话不会恢复。
- 笔记富文本保存在 localStorage 的 `interview-notes-html` 键中。
- 排行榜记录保存在 localStorage 的 `interview-leaderboard` 键中。
- 排行榜每场成绩包含昵称、岗位、综合得分和日期。
- 笔记内容会在浏览器端保存，不会上传到服务端。
- `resumes` 表已预留，但本阶段尚未提供简历上传和解析接口。

## 说明与限制

- 登录/注册现在由服务端校验并写入 MySQL，不再是与后端无关的演示逻辑。
- `testuser` / `TestPass123!` 是通过 `npm run db:seed-test` 创建的本地演示账号，仅用于本地验证，部署前应删除或改密。
- 注册后的昵称即登录账号，当前版本不支持修改昵称和找回密码。
- 微信登录、QQ 登录、忘记密码按钮仍为演示提示，尚未接入第三方服务。
- 尚未实现简历上传、题库/RAG 和面试记录入库，这些属于后续阶段。
- 排行榜和笔记仅保存在当前浏览器；多人使用同一浏览器时会共享这些本地数据。
- 语音识别依赖浏览器实现，部分浏览器可能不支持，建议使用 Chrome 或 Edge。
- 单题语音识别依赖网络服务，麦克风权限被拒绝或无网络时可能无法使用。
- 面试结束后不会自动保存报告、提升方案或对话记录。
- 岗位、难度、轮数、限时和评分维度集中在 `shared/interview-config.js` 中；DeepSeek 模型名在 `backend/lib/deepseek.js` 中配置。
