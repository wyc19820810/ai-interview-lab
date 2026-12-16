# ai-interview-lab

```markdown
# AI 模拟面试与能力提升平台

一个基于 Next.js 的 AI 模拟面试 Web 应用。用户可以选择目标岗位、配置面试难度与模式，与 AI 面试官进行文字或语音对话，面试结束后获得多维评分报告、个性化提升方案，并可使用星标笔记和本地排行榜。

## 功能特性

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
- **图表**：Recharts 雷达图
- **富文本编辑器**：react-quill-new
- **语音能力**：浏览器 Web Speech API（SpeechSynthesis + SpeechRecognition）

## 运行要求

- 建议使用较新的 Node.js LTS 版本。
- 需要可用的 DeepSeek API Key。
- 语音面试建议使用 Chrome 或 Edge 浏览器，并允许麦克风权限。

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

在项目根目录创建 `.env.local`，写入：

```env
DEEPSEEK_API_KEY=你的 DeepSeek API Key
```

`DEEPSEEK_API_KEY` 仅在服务端接口中使用，不会暴露到浏览器端。

### 3. 启动开发服务

```bash
npm run dev
```

打开浏览器访问 [http://localhost:3000](http://localhost:3000)。

### 4. 生产构建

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

## 使用流程

1. **首页**：点击“开始”，或直接选择岗位进入。
2. **登录/注册**：输入昵称和密码。当前为演示模式，不会校验或保存真实账号。
3. **选择岗位**：选择 Web 前端工程师或 Python 数据工程师。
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

```text
ai-interview-lab-main/
├── app/
│   ├── api/
│   │   ├── chat/route.js        # 面试官对话接口
│   │   ├── plan/route.js        # 个性化提升方案接口
│   │   └── report/route.js      # 面试评分报告接口
│   ├── components/
│   │   ├── WelcomeStep.js       # 首页欢迎页
│   │   ├── LoginStep.js         # 登录/注册演示页
│   │   ├── PositionStep.js      # 岗位选择页
│   │   ├── ConfigStep.js        # 面试配置页
│   │   ├── InterviewStep.js     # 面试间
│   │   ├── InterviewerAvatar.js # 面试官头像
│   │   ├── ReportLandingStep.js # 面试结束页
│   │   ├── ReportStep.js        # 报告/方案切换页
│   │   ├── ReportView.js        # 报告雷达图和评分展示
│   │   ├── NextActionsStep.js   # 面试后操作页
│   │   ├── NotesStep.js         # 笔记页
│   │   ├── RichTextEditor.js    # 富文本编辑器封装
│   │   └── LeaderboardStep.js   # 排行榜页
│   ├── hooks/
│   │   └── useSpeech.js         # 语音朗读与语音识别 Hook
│   ├── globals.css              # 全局与自定义样式
│   ├── layout.js                # 根布局
│   └── page.js                  # 主流程与状态管理
├── AGENTS.md
├── package.json
├── package-lock.json
├── postcss.config.mjs
└── README.md
```

## API 说明

### `POST /api/chat`

根据面试配置和对话历史生成 AI 面试官回复。

请求示例：

```json
{
  "position": "Web前端工程师",
  "nickname": "候选人",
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

### `POST /api/report`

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

### `POST /api/plan`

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

- 面试对话、报告、提升方案、当前步骤保存在 React 内存状态中，刷新页面后会丢失。
- 笔记富文本保存在 localStorage 的 `interview-notes-html` 键中。
- 排行榜记录保存在 localStorage 的 `interview-leaderboard` 键中。
- 排行榜每场成绩包含昵称、岗位、综合得分和日期。
- 笔记内容会在浏览器端保存，不会上传到服务端。

## 说明与限制

- 当前登录/注册为演示功能，仅校验前端输入；密码不会发送到服务端，也不会创建真实账号。
- 微信登录、QQ 登录、忘记密码按钮均为演示提示，尚未接入第三方服务。
- 项目目前没有数据库，排行榜和笔记仅保存在当前浏览器。
- 语音识别依赖浏览器实现，部分浏览器可能不支持，建议使用 Chrome 或 Edge。
- 单题语音识别依赖网络服务，麦克风权限被拒绝或无网络时可能无法使用。
- 面试结束后不会自动保存报告、提升方案或对话记录。
- 如需更换岗位、难度或模型，需要修改对应接口和组件中的配置。
```
