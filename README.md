# AI 模拟面试与能力提升平台

一个基于 Next.js 的 AI 模拟面试 Web 应用。用户可以选择 Web 前端或 Python 算法方向，配置面试难度与模式，与 AI 面试官进行文字或语音对话；面试结束后获得按岗位差异化权重计算的五维评估报告和个性化提升方案，并可在 MySQL 中查看长期保存的纯问答面试记录、收藏题；面试记录、收藏题、面试报告和提升报告都可以导出 PDF 用于复盘。

当前版本已经接入 MySQL 数据层、真实登录鉴权、个人简历、持久化面试记录和收藏题：账号、密码哈希与登录会话保存在 MySQL 中，通过 httpOnly Cookie 维持会话；未登录时无法调用简历、面试官对话、评分报告、提升方案、面试记录和收藏题接口。用户登录后可以上传图片、Word（`.doc`/`.docx`）或 PDF 简历，也可以手动录入和修改解析文本；AI 会读取本轮简历，用于个性化提问和后续建议，但面试评分仍只依据当轮回答。面试完成并生成报告后，本轮问答、报告、提升方案和简历快照会保存到 MySQL；在顶部“面试记录”中查看问答过程，在“面试报告”“提升报告”中分别回看评分与改进建议，每条面试记录中的考官问题都可以收藏到“收藏题”。AI 面试还会优先从当前岗位的四类题库和共享的脑洞题库中挑选候选题，结合本轮简历进行提问，并通过本地知识库检索补充岗位技术栈、常见考点和优秀回答范例作为参考；收藏题命中题库时会显示参考答案与评分标准。

## 功能特性

- **真实账号体系**：支持注册、登录、退出和刷新后恢复登录状态。
- **个人简历**：登录后上传图片、Word（`.doc`/`.docx`）或 PDF 简历，支持 PDF 文本提取、Word 解析、图片/扫描版 PDF 的 OCR 文字识别，以及手动录入和修改文字。
- **简历驱动的个性化面试**：每轮面试前可以选择使用当前简历、修改简历或跳过；画像只作为提问追问和提升建议的背景信息，不改变评分的依据。
- **岗位选择**：支持 Web 前端工程师、Python 算法工程师两个岗位（兼容旧记录的“Python 数据工程师”名称）。
- **岗位差异化评估**：两个岗位使用不同的五维权重、评估重点和评分细则；配置页和报告中都会展示当前岗位的评估标准。
- **面试配置**：通过三档滑块选择低/中/高难度（默认中难度，拖动时会向档位磁吸并自动吸附），可开启压力面、脑洞题或全英文面试模式。
- **文字面试**：以聊天形式与 AI 面试官多轮对话，回答输入区固定在页面底部并横向铺满，聊天区高度随视口自适应，结束面试按钮无需滚动即可看到；新问题出现时消息区会自动滚动到最新问题。
- **语音面试**：使用浏览器 Web Speech API 实现面试官朗读与语音回答识别，底部“语音转文字”框实时显示并保留最近一次识别文本；全英文模式下切换为英文朗读与英文语音识别。
- **限时答题与可视化读条**：包含整场面试总倒计时、单题语音/文字回答倒计时（文字比语音稍长）和文字字数限制；等待回答时面试界面回答区右侧上方显示竖向剩余时间读条，读条上带有随剩余时间移动的小方块。
- **智能追问**：AI 根据岗位、难度、模式和候选人回答动态提问与追问。
- **压力面模式**：更严厉的面试语气、暗黑风格界面和多位面试官头像。
- **面试报告**：生成专业知识、专业技能经验、语言表达与沟通、逻辑思维、岗位适配度五个维度的评分及综合得分；同时参考当前用户本次之前、同岗位/同方向最近三次历史面试（不含本次，历史不足三次时使用已有记录；没有同方向历史时不进行过往对比），列出本次相对历史的提升与不足。历史对比只用于对比展示，不参与本次五维评分。AI 评价位于报告下半部分并全宽居中展示：先以左右两栏列出本次优点、缺点概括；存在同岗位历史面试对比时，在优缺点与具体评价之间展示“与过往面试对比”；最后在下方展示具体评价。具体评价支持分段、加粗和下划线强调重点。读取历史记录时，旧版混合方向的历史对比会按当前同岗位重新计算，旧单段评价会自动分段并加粗小标题。
- **个性化提升方案**：结合完整面试记录、五维评分、岗位权重与回答证据生成 Markdown 提升方案；页面展示评分依据与关注优先级，按标题、列表和加粗/下划线/大字号排版，并支持重新生成；不参考历史面试、不生成“与过往面试对比”。
- **持久化面试记录**：完成的面试自动保存问答、报告、提升方案、配置与简历快照；登录后可按账号在顶部“面试记录”中查看纯问答过程，并按 Web 前端 / Python 算法方向切换；考官题目下方可展开查看匹配到的标准答案，题库未匹配时可查看按当前面试内容生成的答题思路，在独立的“面试报告”“提升报告”页面回看结果。
- **题目收藏**：文字面试和面试记录中的考官问题都可以星标收藏，按账号持久化；收藏时会同步保存标准答案或答题思路，顶部“收藏题”页面集中查看、取消收藏，并可按岗位方向切换。
- **题库驱动面试**：内置前端 208 题、Python 110 题、脑洞 520 题（合计 838 题，其中 Python 包含官方 87 题、5 道补漏题和 18 道岗位化扩展题）；前端与 Python 岗位题库互相隔离，脑洞题库两个方向共用。岗位题库覆盖技术知识、项目经历深挖、场景题、行为题四类；AI 面试优先从对应岗位题库和共享脑洞题库的候选题中组织提问，并结合本轮简历；收藏题命中题库时显示标准答案与评分标准。顶部“参考题库”页面可按方向与题型浏览全部题库题、标准答案与评分标准。
- **参考题库**：登录后通过顶部“参考题库”进入；支持在 Web 前端 / Python 算法方向之间切换，左侧按技术知识、项目经历深挖、场景题、行为题、脑洞题（共享）分类筛选，右侧展示对应题目、标准答案和评分标准；默认打开 Web 前端的技术知识。
- **本地知识库与轻量 RAG**：`backend/data/knowledge-base/` 提供 Web 前端、Python 算法和共享行为面的核心技术栈、常见面试考点、优秀回答范例等 Markdown 资料；面试对话、评分报告和提升方案会按岗位与近期对话内容检索知识块并注入提示词，作为本地检索增强生成的参考资料。
- **全局页眉导航**：登录后除进行中的面试间外，页面顶部都有“首页 / 新面试 / 面试记录 / 收藏题 / 参考题库 / 面试报告 / 提升报告 / 笔记 / 排行榜”导航，并显示当前昵称与退出登录入口；点击“首页”返回欢迎页。
- **首页登录状态入口**：未登录时首页主按钮为“登录”，点击进入登录/注册页；已登录时显示“进入面试”，点击进入准备简历页，右上角显示当前登录账号，并在按钮下方显示带下划线的“切换账号”文本入口。点击“切换账号”进入登录页；如果未登录其他账号而直接返回首页，会自动保留原账号的登录状态，无需重新输入密码；成功登录其他账号后则切换到新账号。
- **全局品牌水印**：除专门的水印预览页外，页面通过根布局显示“面衡·InterGauge”水印，浅色界面使用黑色文字，暗黑压力面自动切换为白色文字；欢迎页水印放大显示；效果预览页为 `/watermark-preview`。
- **首页开场动画**：首次打开首页时展示“面衡·InterGauge”品牌图标、主标题和“挖掘你的更多可能”，随后淡出进入主页面。
- **PDF 导出**：面试记录、收藏题、面试报告和个性化提升报告页面都支持导出 A4 PDF。
- **记心得与备忘录笔记**：面试中可单独记录对题目的心得体会；笔记页采用“左侧过往笔记列表 + 右侧编辑器”的备忘录布局，可点击打开、继续修改、新建、重命名和删除笔记并自动保存；左侧标题同时作为导出 PDF 的文件名。富文本编辑器支持更改文字颜色、字号、用可设置颜色的背景做荧光高亮（含“无高亮”清除选项）、撤销/重做和插入本地图片；选中文字或列表序号后右键可打开类似 Word 的格式菜单，支持文字样式、颜色、高亮和列表起始编号重新编号。支持仅导出当前打开的笔记 PDF。记心得与题目收藏互不影响。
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
- **简历解析**：`pdf-parse`（PDF）、`mammoth` + `word-extractor`（Word）、`tesseract.js`（图片与扫描版 PDF 的 OCR，内置离线中英文语言数据）
- **题库数据**：将三份 Word 题库整理为项目内 JSON，通过种子脚本导入 MySQL 的 `question_bank` 表
- **本地知识库**：按岗位组织的 Markdown 知识块 + 英文词/中文双字检索（轻量 RAG 基础，不依赖向量数据库）
- **PDF 导出**：`html2canvas-pro` + `jsPDF`（在浏览器端生成 A4 分页 PDF）

## 运行要求

- 建议使用 Node.js 22 LTS 或更新版本（`db:init` 使用 Node 的 `--env-file` 参数；`pdf-parse` 要求 Node 20.16+ / 22.3+）。
- 需要 MySQL 8 或更高版本，数据库字符集使用 `utf8mb4`。
- 需要可用的 DeepSeek API Key。
- 语音面试建议使用 Chrome 或 Edge 浏览器，并允许麦克风权限。
- 简历上传需要 Node 进程对 `backend/uploads/resumes/` 拥有写权限；目录会在第一次上传时自动创建。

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

该命令会依次执行 `backend/sql/*.sql`，创建 `users`、`auth_sessions`、`resumes`、`interview_sessions`、`interview_messages`、`favorites` 和 `question_bank` 表。已有数据库也可以重复执行，脚本只会创建缺失的表，并幂等补齐 `interview_messages.answer_outline` 列、`interview_sessions.history_comparison`/`report_analysis` 列和 `favorites` 的答案/评分/来源字段。接着导入题库数据：

```bash
npm run db:seed-questions
```

该命令会读取 `backend/data/question-banks/*.json`，向 `question_bank` 写入前端 208 题、Python 110 题和脑洞 520 题（共 838 题）；重复执行会按 `(bank, question_hash)` 幂等更新，并删除已从文档中移除的旧题。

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
| `npm run db:seed-questions` | 读取 `.env.local`，将三份题库 JSON 幂等导入 `question_bank` 表 |
| `npm run db:seed-test` | 读取 `.env.local`，创建或重置本地演示测试账号 `testuser` |
| `npm run test:auth` | 对已启动的服务执行登录/鉴权冒烟测试（默认 `http://127.0.0.1:3000`，可用 `BASE_URL` 覆盖；会清理本次创建的用户） |
| `npm run test:history` | 对已启动的服务执行面试记录接口测试（默认 `http://127.0.0.1:3000`，可用 `BASE_URL` 覆盖；会清理本次创建的用户） |
| `npm run test:favorites` | 对已启动的服务执行收藏题接口测试（默认 `http://127.0.0.1:3000`，可用 `BASE_URL` 覆盖；会清理本次创建的用户） |
| `npm run test:question-bank` | 校验题库行数与收藏题标准答案匹配、方向隔离（需先 `db:seed-questions`；会清理测试用户） |
| `npm run test:role-bank` | 校验岗位配置、四类题配额、脑洞共享、岗位权重与知识库检索提示（直接连接数据库，不启动服务） |

### 验证鉴权接口

先启动开发或生产服务，再在另一个终端运行：

```bash
npm run test:auth
```

脚本会验证未登录拦截、注册、登录、Cookie 属性、`/api/auth/me`、退出登录和会话失效等关键路径。已登录的 `/api/chat` 测试使用非法岗位触发业务校验，不会调用模型服务。脚本会在数据库中创建随机测试账号，结束后尝试通过 `DATABASE_URL` 删除该账号；建议连接独立的测试数据库运行。如需测试不同端口，可设置 `BASE_URL`，例如 PowerShell：`$env:BASE_URL="http://127.0.0.1:3100"; npm run test:auth`。

### 验证面试记录接口

先启动服务并确保已执行 `npm run db:init`，再运行：

```bash
npm run test:history
```

脚本会验证未登录拦截、保存面试记录、同一 `interviewId` 重复保存的幂等更新、列表摘要、详情读取、提升方案保存、不同用户之间的数据隔离、非法参数和用户删除后的级联清理。测试账号会在结束时删除，建议连接独立的测试数据库运行；同样支持 `BASE_URL` 覆盖默认地址。

### 验证收藏题接口

先启动服务并确保已执行 `npm run db:init`，再运行：

```bash
npm run test:favorites
```

脚本会验证未登录拦截、空题目和非法参数校验、收藏、重复收藏幂等、收藏列表、不同用户之间的数据隔离、取消收藏、非法编号，以及删除用户后的级联清理。测试账号会在结束时删除，同样支持 `BASE_URL` 覆盖默认地址。

### 验证题库与收藏题标准答案

先执行 `npm run db:init` 和 `npm run db:seed-questions`，启动服务后运行：

```bash
npm run test:question-bank
```

脚本会核对题库行数（208 / 110 / 520）、Python 题库的 23 道额外收录题，并验证收藏题标准答案：带问候语的前端题目仍能匹配前端题库答案、前端岗位可匹配共享脑洞题及其评分标准、方向题库互不串库、Python 岗位匹配 Python 题库、题库外的收藏题保持无答案；测试账号会在结束时删除。

### 验证岗位化题库、知识库与评估标准

确保已配置 `.env.local` 并执行 `npm run db:init`、`npm run db:seed-questions`，然后在项目根目录运行：

```bash
npm run test:role-bank
```

该脚本直接连接 MySQL，不创建测试用户，也不需要先启动服务；会校验两个岗位配置与旧名称兼容、前端/Python 四类题覆盖与候选题配额、脑洞题共享、历史已问题目过滤、两个岗位的权重和总分差异、本地知识库的四块检索结果及提示词内容。

### 本地演示测试账号（仅限本地验证）

如果只是想在本地直接登录体验，而不经过注册，请先配置 `.env.local` 并执行 `npm run db:init`，然后运行：

```bash
npm run db:seed-test
```

该命令会在当前数据库中创建或重置固定测试账号：

| 登录昵称 | 密码 |
| --- | --- |
| `testuser` | `TestPass123!` |

- 这个账号只用于本地开发和演示，部署到公开环境前应删除或修改密码。
- 如果登录时提示“昵称或密码错误”，请确认已运行 `npm run db:seed-test`，并且 `.env.local` 中的 `DATABASE_URL` 与初始化时指向同一个数据库。
- `npm run test:auth` 每次会随机生成一个新昵称，不使用这里的固定账号。

## 使用流程

1. **首页**：首次打开首页会先播放“面衡·InterGauge”开场动画并淡出；主页面标题为单行“挖掘你的更多可能”。未登录时点击“登录”进入登录/注册页；已登录时主按钮显示“进入面试”，点击进入准备简历页，右上角显示当前登录账号。下方“切换账号”进入登录页；不输入其他账号而点击“返回首页”会自动回到原账号，无需重新登录；登录其他账号后则会切换到新账号。
2. **登录/注册**：输入昵称和密码，服务端校验后创建真实账号并自动登录。勾选“记住我”时会保持 30 天登录，否则会话默认有效 1 天。
3. **准备简历**：可以上传图片、Word（`.doc`/`.docx`）或 PDF，也可以切换到“手动录入”直接填写文字；已有简历会先展示当前内容和解析文本，可修改或直接使用。点击“使用这份简历继续”进入下一步，或点击“跳过本轮，不使用简历”继续。
4. **选择岗位**：选择 Web 前端工程师或 Python 算法工程师。
5. **配置面试**：查看当前岗位的评估重点、四类题型覆盖和权重摘要；通过带三个难度点和磁吸吸附的滑块（或点击下方低/中/高标签）设置难度，也可用键盘方向键切换；配置压力面、脑洞题和全英文面试，并查看本轮将使用的简历文件名（或“本轮未使用简历”）。
6. **进入面试间**：
   - 可选择“静音模式（文字）”进行文字对话，回答输入区位于页面底部、横向铺满内容区；
   - 或选择“仿真模式（语音）”进行语音面试，底部“语音转文字”框会实时显示识别内容，并在提交后保留最近一次识别文本；
    - 文字面试中可点击考官问题旁的星标按钮收藏题目；点击“记心得”按钮可另外记录心得体会；
    - 两种模式在等待回答时，回答区右侧上方都会显示竖向的本题剩余时间读条，小方块随剩余时间移动；单题时间用完会自动提交当前输入或已识别的回答；
    - AI 面试会优先从当前岗位对应的方向题库候选题中提问，岗位题库覆盖技术知识、项目经历深挖、场景题和行为题，开启脑洞题时从共享脑洞题库抽取候选题；同时参考本地知识库和本轮简历进行追问，但简历和知识库不改变评分依据；
    - 开启“全英文面试”后，面试官问句、追问和评价会使用英文，并要求候选人也用英文回答；语音模式下使用英文朗读问题，语音识别也会切换为英文；
    - 达到轮数、总时长耗尽或手动点击后可结束面试；语音面试中如果面试官仍在朗读题目时点击“结束面试”，会立即停止朗读并结束，这道尚未读完的题既不会计入已答题数，也不会参与评分。
7. **查看结果**：结束面试后，结束页会展示“您的得分”、本次已答题数和到秒的用时，再提供“查看面试报告”“个性化定制提升方案”“跳过”入口。面试报告显示按岗位权重计算的综合得分、岗位评估重点、权重和五维评分标准；提升方案会列出作为依据的五维得分、权重与关注优先级，按 Markdown 标题、列表和重点强调排版，重点关键词使用加粗、下划线和略大字号，AI 会结合本地知识库与本轮简历给出更贴合经历的建议，但评分只基于面试回答。报告和方案页面都可以导出 PDF。
8. **后续操作**：在“接下来你想做什么？”页面可以查看排行榜、再来一次或进入笔记页；面试记录不再放在这里。
9. **页眉导航与复盘**：登录后除进行中的面试间外，页面顶部固定显示全局页眉，包含“首页、新面试、面试记录、收藏题、参考题库、面试报告、提升报告、笔记、排行榜”按钮，以及当前昵称和退出登录入口；点击“首页”回到欢迎页。
   - “面试记录”只展示每场面试的提问和回答（文字面试直接保存，语音面试的回答也会转成文字保存），不混入报告和简历；读取时去除题目前置问候/寒暄，只显示实际题目；页面顶部提供 Web 前端 / Python 算法方向切换，只显示所选方向的记录；每条考官题目下方提供“展开/收起标准答案”折叠区，命中题库时显示标准答案、评分标准与来源，未命中时若已生成答题思路则显示“展开/收起答题思路”，若也未生成则提示暂未匹配；
   - “收藏题”集中展示在文字面试和面试记录中收藏的考官问题，并可按岗位方向切换；收藏时一并保存标准答案或答题思路，读取时同样去除题目前置问候语；命中题库的题目会同时显示标准答案、评分标准（如有）和所属题库分类；
   - “面试报告”和“提升报告”用于回看已保存的评分或提升方案，没有提升方案时可以在页面内生成；
   - “面试记录”“收藏题”“面试报告”“提升报告”页面右上角都有“导出 PDF”按钮，在浏览器中生成 A4 PDF。
   - “笔记”页左侧是过往笔记列表，右侧是当前笔记的富文本编辑器；可点击打开、继续修改、新建、重命名或删除笔记；修改会自动保存到当前浏览器；工具栏可设置字号、文字颜色、背景高亮（含“无高亮”）以及撤销/重做和插入本地图片；选中文字或列表序号后右键可打开格式菜单并重新编号列表；导出 PDF 只包含当前打开的笔记。
10. **参考题库**：登录后从页眉“参考题库”进入；页面上方切换 Web 前端 / Python 算法方向，左侧选择题目类型，右侧显示题目、标准答案和评分标准；默认打开 Web 前端的技术知识。

## 面试规则

| 项目 | 规则 |
| --- | --- |
| 面试总时长 | 20 分钟（1200 秒） |
| 最大回答轮数 | 5 轮 |
| 单题语音回答限时 | 低 60 秒 / 中 120 秒 / 高 180 秒 |
| 单题文字回答限时 | 低 90 秒 / 中 180 秒 / 高 270 秒 |
| 单题文字字数限制 | 低 100 字 / 中 200 字 / 高 300 字 |
| 面试岗位 | Web 前端工程师、Python 算法工程师 |
| 面试难度 | 低、中、高 |
| 全英文面试 | 可选；要求问题与回答使用英文，语音模式使用英文朗读与语音识别 |
| 语音静音自动提交 | 检测到停顿约 3 秒后提交当前识别内容 |

## 项目结构

项目仍由 Next.js 单进程运行。`app/` 只保留路由入口；页面与浏览器端代码在 `frontend/`，服务端处理与数据访问在 `backend/`，前后端共享的配置与校验在 `shared/`。

```text
ai-interview-lab-main/
├── app/
│   ├── layout.js                  # 根布局（Next.js 入口，挂载全局品牌水印与首页开场动画）
│   ├── page.js                    # 首页路由入口，转发到 frontend/pages/HomePage.js
│   ├── avatar-preview/page.js     # 面试官头像预览页
│   ├── watermark-preview/page.js  # 面衡·InterGauge 水印效果预览页
│   ├── api/
│   │   ├── auth/
│   │   │   ├── register/route.js  # 注册入口（转发到 backend/handlers/auth/register.js）
│   │   │   ├── login/route.js     # 登录入口（转发到 backend/handlers/auth/login.js）
│   │   │   ├── logout/route.js    # 退出入口（转发到 backend/handlers/auth/logout.js）
│   │   │   └── me/route.js        # 当前用户入口（转发到 backend/handlers/auth/me.js）
│   │   ├── chat/route.js          # 对话入口（转发到 backend/handlers/chat.js）
│   │   ├── plan/route.js          # 提升方案入口（转发到 backend/handlers/plan.js）
│   │   ├── report/route.js        # 报告入口（转发到 backend/handlers/report.js）
│   │   ├── resume/route.js        # 简历入口（转发到 backend/handlers/resume.js）
│   │   ├── question-bank/route.js # 参考题库查询入口
│   │   ├── favorites/
│   │   │   ├── route.js           # 收藏题列表/收藏入口
│   │   │   └── [id]/route.js      # 取消收藏入口
│   │   └── interviews/
│   │       ├── route.js           # 面试记录列表/保存入口
│   │       └── [id]/route.js      # 面试记录详情/提升方案入口
├── frontend/
│   ├── pages/
│   │   └── HomePage.js            # 主流程、登录恢复与状态管理
│   ├── components/
│   │   ├── AppHeader.js           # 登录后的全局页眉与多按钮导航
│   │   ├── BrandWatermark.js      # 全局品牌水印（浅色黑字 / 暗色白字）
│   │   ├── HomeIntroSplash.js     # 首页开场动画（品牌图标、主标题、标语、淡出）
│   │   ├── WelcomeStep.js         # 首页欢迎页
│   │   ├── LoginStep.js           # 真实登录/注册页
│   │   ├── ResumeStep.js          # 简历读取、上传、手动录入与修改
│   │   ├── PositionStep.js        # 岗位选择页
│   │   ├── ConfigStep.js          # 面试配置页（展示岗位评估重点与四类题覆盖）
│   │   ├── InterviewStep.js       # 面试间（含收藏题与记心得）
│   │   ├── InterviewerAvatar.js   # 面试官头像
│   │   ├── FavoriteButton.js      # 收藏题星标按钮
│   │   ├── PdfExportButton.js     # 导出 PDF 按钮
│   │   ├── ReportLandingStep.js   # 面试结束页
│   │   ├── ReportStep.js          # 面试报告/提升报告切换页（含导出）
│   │   ├── ReportView.js          # 报告雷达图、五维评分与岗位评估标准展示
│   │   ├── ReportCenterStep.js    # 页眉进入的面试报告/提升报告中心
│   │   ├── QuestionBankStep.js    # 参考题库页面（方向/类型筛选与答案展示）
│   │   ├── NextActionsStep.js     # 面试后操作页
│   │   ├── PositionTabs.js        # 通用岗位方向切换胶囊按钮
│   │   ├── NotesStep.js           # 备忘录式笔记页（列表、新建、重命名/删除、自动保存与导出）
│   │   ├── RichTextEditor.js      # 富文本编辑器封装（右键格式菜单、颜色/高亮、图片、列表重编号）
│   │   ├── NoteQuillEditor.js     # Quill 客户端包装（list-start 编号属性与格式注册）
│   │   ├── LeaderboardStep.js     # 排行榜页
│   │   ├── HistoryStep.js         # 面试问答记录、记录页收藏与导出
│   │   └── FavoritesStep.js       # 收藏题列表、标准答案与导出
│   ├── hooks/
│   │   ├── useSpeech.js           # 语音朗读与语音识别 Hook
│   │   └── useFavorites.js        # 收藏题加载、切换和状态管理 Hook
│   ├── lib/
│   │   ├── api-client.js          # 客户端 JSON/FormData 请求（超时、错误处理）
│   │   ├── favorite-api.js        # 收藏题读取、新增和删除请求
│   │   ├── format.js              # 日期与时长格式化
│   │   ├── export-pdf.js          # html2canvas-pro + jsPDF 的 A4 分页导出
│   │   ├── interview-api.js       # 面试对话/报告/提升方案请求
│   │   ├── interview-history-api.js # 面试记录读取、保存与方案更新请求
│   │   ├── notes.js               # 心得纯文本转安全 HTML
│   │   ├── memo-store.js          # 多笔记存储、旧版迁移与标题/预览生成
│   │   ├── note-images.js         # 本地图片读取、压缩与嵌入
│   │   ├── note-list-start.js     # 列表重新编号的 counter 样式与 HTML 属性同步
│   │   ├── position-groups.js     # 按岗位方向归类记录/收藏并生成标签
│   │   ├── resume-api.js          # 简历读取、上传、保存文本和删除请求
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
│   │   ├── favorite.js             # 取消收藏处理
│   │   ├── favorites.js            # 收藏题列表与收藏处理
│   │   ├── interviews.js           # 面试记录列表与保存处理
│   │   ├── interview.js            # 面试记录详情与方案更新处理
│   │   ├── plan.js                # 个性化提升方案处理
│   │   ├── report.js              # 面试评分报告处理
│   │   ├── question-bank.js       # 参考题库查询处理
│   │   └── resume.js              # 简历上传、解析、读取、修改与删除处理
│   ├── lib/
│   │   ├── auth.js                # 会话与 Cookie 工具
│   │   ├── answer-outlines.js     # 按当前面试内容生成答题思路
│   │   ├── database-url.cjs       # DATABASE_URL 解析（连接与脚本共用）
│   │   ├── db.js                  # MySQL 连接池
│   │   ├── deepseek.js            # DeepSeek 请求封装（超时与统一错误）
│   │   ├── interview-records.js    # 面试记录校验、查询与序列化（按岗位重算总分）
│   │   ├── knowledge-base.js        # 本地知识库 Markdown 分块、检索与提示词组装
│   │   ├── messages.js            # 对话消息校验与上限控制
│   │   ├── parse-resume.js        # PDF/Word/图片解析与 OCR
│   │   ├── question-bank.js       # 方向题库/脑洞题库候选筛选、答案匹配与参考题库查询
│   │   └── resume-context.js      # 将简历文本组装为 AI 提示背景
│   ├── data/
│   │   ├── knowledge-base/        # 岗位知识库 Markdown（Web 前端、Python 算法、共享行为面）
│   │   └── question-banks/        # 题库 JSON（前端 208、Python 110、脑洞 520）与来源说明
│   ├── ocr-data/                  # 离线 Tesseract 中英文语言数据与来源说明
│   ├── uploads/                   # 运行时上传目录（backend/uploads/，已加入 .gitignore）
│   ├── scripts/
│   │   ├── init-db.js             # 数据库初始化脚本
│   │   ├── seed-question-bank.mjs # 将题库 JSON 幂等导入 MySQL
│   │   ├── seed-test-user.mjs     # 创建/重置本地演示测试账号
│   │   ├── test-auth.mjs          # 登录鉴权冒烟测试（需服务已启动）
│   │   ├── test-history.mjs       # 面试记录接口测试（需服务已启动）
│   │   ├── test-favorites.mjs     # 收藏题接口测试（需服务已启动）
│   │   ├── test-question-bank.mjs # 题库与收藏题标准答案测试（需服务已启动）
│   │   └── test-role-bank.mjs     # 岗位化题库、评估权重与知识库检索测试
│   └── sql/
│       ├── 001_init.sql           # 用户、会话与简历表结构
│       ├── 002_interview_history.sql # 面试记录与对话表结构（含 answer_outline 列）
│       ├── 003_favorites.sql      # 收藏题表结构（含答案与答题思路来源字段）
│       └── 004_question_bank.sql  # 题库表结构
├── shared/
│   ├── credentials.js             # 昵称/密码校验（含 bcrypt 72 字节限制）
│   ├── favorite-utils.js          # 收藏题清洗/规范化与长度限制
│   ├── question-text.js           # 题目前置问候语清洗
│   ├── interview-config.js        # 岗位、题型、评估权重、难度、轮数、时长与评分维度
│   └── resume-config.js           # 简历文件类型、大小与文本长度限制
├── public/
│   ├── brand/                     # 面衡·InterGauge 品牌水印 logo
│   └── interviewers/              # 面试官头像资源
├── AGENTS.md
├── .env.example
├── next.config.mjs                # 服务端依赖外部化配置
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
| `resumes` | 用户当前简历 | `user_id`、`original_name`、`storage_path`、`file_size`、`extracted_text`、`parse_status`、`is_current` |
| `interview_sessions` | 已结束的面试记录 | `user_id`、`client_id`、岗位/配置、简历快照、五维分数、总分、报告、历史面试对比（`history_comparison`）、报告优缺点分析（`report_analysis`）、提升方案、起止时间 |
| `interview_messages` | 面试对话消息 | `interview_id`、`message_index`、`role`、`content`、`answer_outline`（按需生成的答题思路） |
| `favorites` | 用户收藏的面试题 | `user_id`、`question_hash`（同用户题目去重）、`question`、`position`、来源面试与消息序号、答案/评分及答题思路来源字段 |
| `question_bank` | AI 面试题库 | `bank`、`question_hash`、`question`、`answer`、`scoring`、`section_name`、`category`、`difficulty`、`source_order`、`is_extra` |

- 密码使用 bcrypt（cost 10）哈希后保存，数据库不保存明文密码。
- 会话使用 32 字节随机令牌；数据库只保存令牌的 SHA-256 摘要。
- 会话默认有效期 1 天，勾选“记住我”后有效期 30 天。
- `auth_sessions.expires_at` 过期后，查询当前用户会返回未登录。
- 简历文件本身保存在 `backend/uploads/resumes/`，数据库只保存文件名、私有存储路径、大小、解析出的文本和当前标记；同一用户成功上传新简历后替换旧的简历记录和文件。
- 面试记录不自动过期，按当前用户隔离保存；同一用户相同的 `client_id` 重复保存时会更新原记录，不会重复插入。
- 删除用户时，其登录会话、简历和面试记录会通过外键级联删除。
- 收藏题按用户隔离保存，同一用户重复收藏同一道题（规范化后文本相同）不会产生重复记录；删除用户时也会级联删除。
- 题库数据由 `npm run db:seed-questions` 导入，按 `(bank, question_hash)` 幂等更新；题库分为前端 208 题、Python 110 题（官方 87 题、5 道补漏题和 18 道岗位化扩展题）和脑洞 520 题，其中脑洞题库由前端和 Python 方向共用。
- 收藏题表保存收藏时的答案快照（`answer`、`scoring`、`answer_source`、题库标签等）；读取时仍优先按岗位匹配方向题库（前端或 Python）及共享脑洞题库，未命中时返回已保存的答题思路/答案；旧收藏缺少答案字段时，会从来源面试记录的 `answer_outline` 回填。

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

### 面试记录接口（均需登录）

面试记录接口统一返回 `Cache-Control: no-store`，只允许读取或修改当前登录用户自己的记录。对话最多 60 条、单条最多 4000 个字符、总字符数最多 60000；记录不会自动过期。页面上的“面试记录”只渲染其中的问答消息，报告和提升方案分别在“面试报告”“提升报告”页面展示。

#### `GET /api/interviews`

返回当前用户最近 100 条面试记录摘要，按结束时间倒序：

```json
{
  "interviews": [
    {
      "id": 1,
      "clientId": "7f2a9c1e-...",
      "position": "Web前端工程师",
      "difficulty": "中",
      "stressMode": false,
      "brainTeaser": false,
      "resumeName": "resume.pdf",
      "totalScore": 72.8,
      "hasPlan": true,
      "messageCount": 8,
      "startedAt": "2026-12-16T10:00:00.000Z",
      "endedAt": "2026-12-16T10:20:00.000Z",
      "createdAt": "2026-12-16T10:20:03.000Z"
    }
  ]
}
```

#### `POST /api/interviews`

保存或更新一场已结束的面试。请求体示例：

```json
{
  "interviewId": "7f2a9c1e-...",
  "position": "Web前端工程师",
  "difficulty": "中",
  "stressMode": false,
  "brainTeaser": false,
  "messages": [
    { "role": "assistant", "content": "请先做一下自我介绍。" },
    { "role": "user", "content": "我做过一个 React 项目……" }
  ],
  "report": {
    "knowledge": 80,
    "experience": 75,
    "communication": 70,
    "logic": 65,
    "match": 60,
    "feedback": "……",
    "strengths": ["项目经历描述真实，能说清个人职责。"],
    "weaknesses": ["系统设计深度和边界讨论还不够充分。"]
  },
  "resumeName": "resume.pdf",
  "resumeText": "……",
  "startedAt": "2026-12-16T10:00:00.000Z",
  "endedAt": "2026-12-16T10:20:00.000Z",
  "plan": "可选的提升方案"
}
```

`report` 必须包含五个 0–100 的整数维度分数和非空的 `feedback`，`totalScore` 由服务端重新计算。`strengths`/`weaknesses` 为可选的字符串数组（最多 3 条），服务端会校验并规范化，缺失或为空时按五维得分生成兜底，并保存到 `interview_sessions.report_analysis`。若 `report` 携带 `/api/report` 生成的历史对比对象 `historyComparison`，服务端会校验并规范化后保存到 `interview_sessions.history_comparison`。`plan` 可选；更新已有记录时如果没有提供 `plan`，已有的提升方案会保留。首次保存返回 `201`，同一 `interviewId` 再次保存返回 `200`。

#### `GET /api/interviews/[id]`

返回当前用户的一条完整面试记录，包含 `report`（含由 `report_analysis` 读取或回退生成的 `strengths`/`weaknesses`，如有历史对比则含 `historyComparison`）、`messages`、`plan`、`resumeText`、`resumeName` 和面试配置。`messages` 中 role 为 `assistant` 的题目会先去除非题目的前置问候语，再优先按当前岗位题库与共享脑洞题库匹配，命中时附带 `answer`、`scoring`、`matchedQuestion`、`answerBank`、`answerBankLabel`、`answerCategory`、`answerDifficulty`，`answerSource` 为 `bank`；未命中题库但存在已保存的 `answer_outline` 时，`answer` 为答题思路、`answerSource` 为 `outline`；都没有时 `answer`/`scoring` 为 `null`、`answerSource` 为 `null` 且字符串字段为空。请求 `?withOutlines=1` 时，只对无题库答案且无已保存答题思路的 assistant 题目，按当前岗位、难度、题目和上一轮用户回答生成 3–6 条答题思路并写回 `interview_messages.answer_outline`；DeepSeek 未配置或生成失败时仍返回原记录。记录不存在或不属于当前用户时返回 `404`。

#### `PATCH /api/interviews/[id]`

保存或更新该记录对应的提升方案。请求体：

```json
{
  "plan": "## 薄弱点\n……"
}
```

成功返回 `{ "ok": true, "plan": "……" }`；方案为空或超长返回 `400`，记录不存在或不属于当前用户返回 `404`。

### 参考题库接口（需登录）

#### `GET /api/question-bank?position=Web前端工程师&type=technical`

按方向与题目类型返回参考题库。`position` 支持 `Web前端工程师`、`Python算法工程师`（兼容旧 Python 名称）；`type` 支持 `technical`、`project`、`scenario`、`behavior` 和共享的 `brainteaser`。非法方向或类型返回 `400`，未登录返回 `401`，数据库读取失败返回 `503`。响应字段包含 `position`、`type`（`key/label/description`）、`bank`、`count` 和 `questions`；每道题包含 `id`、`bank`、`category`、`question`、`answer`、`scoring`、`difficulty`。

### 收藏题接口（需登录）

收藏题接口统一返回 `Cache-Control: no-store`，只允许读取、添加或删除当前登录用户自己的收藏。题目长度上限为 4000 个字符；保存时会先去除题目前置的问候/寒暄段落，再统一 Unicode 形式、换行和首尾空白；同一用户重复收藏规范化后相同的题目不会产生第二条记录。

#### `GET /api/favorites`

按创建时间倒序返回当前用户的全部收藏题：

```json
{
  "favorites": [
    {
      "id": 1,
      "question": "到底什么是 TCP 连接？",
      "position": "Web前端工程师",
      "sourceInterviewId": "7f2a9c1e-...",
      "sourceMessageIndex": 0,
      "createdAt": "2026-12-16T10:20:03.000Z",
      "answer": "TCP 连接本质上是通信双方维护的一对状态，不是物理线路。……",
      "scoring": null,
      "answerSource": "bank",
      "matchedQuestion": "到底什么是 TCP 连接？",
      "answerBank": "frontend",
      "answerBankLabel": "前端题库",
      "answerCategory": "概念定义题",
      "answerDifficulty": "基础"
    }
  ]
}
```

每个收藏对象会在原有字段之外附带题库匹配结果：岗位为前端或 Python 时，只会在对应方向题库和共享脑洞题库中查找；题库题目文本完整出现在收藏文本中（忽略大小写、空白与标点）时，按最长匹配题目返回标准答案。读取时题库命中优先，`answerSource` 为 `bank`；未命中时返回收藏时保存的答案或答题思路，`answerSource` 常见为 `outline`；旧收藏没有答案字段时，若来源面试消息已有 `answer_outline` 会自动回填。未命中且无保存内容时 `answer`、`scoring`、`matchedQuestion`、`answerBank`、`answerSource` 为 `null`，其余字符串字段为空字符串。

#### `POST /api/favorites`

收藏一道题。请求体（只有 `question` 必填）：

```json
{
  "question": "到底什么是 TCP 连接？",
  "position": "Web前端工程师",
  "interviewId": "7f2a9c1e-...",
  "messageIndex": 0
}
```

可选字段 `answer`、`scoring`、`answerSource`、`answerBankLabel`、`answerCategory`、`answerDifficulty` 用于在收藏时保存历史消息上的标准答案或答题思路快照；`answerSource` 支持 `bank` 或 `outline`，未传且存在答案时会按是否带有 `answerBankLabel` 推断。保存题目时同样会先去除前置问候语；重复收藏同一规范化题目时，只补充原来为空的答案字段，不覆盖已有值。

成功返回 `200` 和收藏后的完整对象：

```json
{
  "favorite": {
    "id": 1,
    "question": "到底什么是 TCP 连接？",
    "position": "Web前端工程师",
    "sourceInterviewId": "7f2a9c1e-...",
    "sourceMessageIndex": 0,
      "createdAt": "2026-12-16T10:20:03.000Z",
      "answer": "TCP 连接本质上是通信双方维护的一对状态，不是物理线路。……",
      "scoring": null,
      "answerSource": "bank",
      "matchedQuestion": "到底什么是 TCP 连接？",
    "answerBank": "frontend",
    "answerBankLabel": "前端题库",
    "answerCategory": "概念定义题",
    "answerDifficulty": "基础"
  }
}
```

题目为空、题目或可选答案字段超长、来源面试标识格式不正确时返回 `400`；未登录返回 `401`。

#### `DELETE /api/favorites/[id]`

取消收藏，返回 `200`：

```json
{
  "ok": true
}
```

记录不存在或不属于当前用户时返回 `404`，编号不是正整数时返回 `400`。

### 简历接口（均需登录）

简历接口统一返回 `Cache-Control: no-store`。单个文件不超过 10MB，解析文本上限为 12000 个字符；支持 `.pdf`、`.doc`、`.docx`、`.png`、`.jpg`、`.jpeg`、`.webp`、`.bmp`。

#### `GET /api/resume`

读取当前用户的简历。没有简历时返回 `200`：

```json
{
  "resume": null
}
```

有简历时返回类似结构：

```json
{
  "resume": {
    "id": 1,
    "originalName": "resume.pdf",
    "mimeType": "application/pdf",
    "fileSize": 68989,
    "text": "张小明\n求职方向：Web 前端工程师……",
    "parseStatus": "parsed",
    "createdAt": "2026-12-16T10:00:00.000Z",
    "updatedAt": "2026-12-16T10:00:00.000Z"
  }
}
```

#### `POST /api/resume`

使用 `multipart/form-data` 上传简历，字段名为 `file`。文件解析成功后返回 `201`，并将当前用户的旧简历替换为新简历：

```json
{
  "resume": {
    "id": 2,
    "originalName": "resume.docx",
    "mimeType": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "fileSize": 18234,
    "text": "……",
    "parseStatus": "parsed"
  },
  "message": "简历已上传并解析成功。"
}
```

解析规则：

- PDF 优先提取文本；文本过少时自动对前 3 页做 OCR；
- Word：`.docx` 使用 `mammoth` 提取，失败或旧版 `.doc` 使用 `word-extractor`；
- 图片使用 `tesseract.js` 本地 OCR，语言为简体中文 + 英文；
- 解析失败返回 `422`，不支持的格式返回 `415`，文件过大返回 `413`，数据库异常返回 `503`。失败的请求不会替换已有简历。

#### `PUT /api/resume`

手动录入或修改当前简历文字。请求体：

```json
{
  "text": "教育背景、项目经历、技术栈等简历文字"
}
```

成功返回 `200` 和保存后的 `resume` 对象。如果当前没有简历，会创建一条“手动录入简历”记录。

#### `DELETE /api/resume`

删除当前用户的简历记录和服务器上的简历文件，返回 `200`：

```json
{
  "ok": true,
  "message": "简历已删除。"
}
```

### `POST /api/chat`（需登录）

根据面试配置、对话历史、岗位题库候选题和本轮简历生成 AI 面试官回复。候选人昵称直接取自当前登录用户，不再接受请求体中的昵称。`resumeText` 可选，前端会把本轮选中的简历快照传入；它只作为个性化提问与追问的背景信息。

后端会按岗位从方向题库筛选候选题（前端题库会再按难度对应基础/进阶/高级，Python 题库不区分难度），过滤掉已经出现在对话中的题目后随机取最多 10 条；开启 `brainTeaser` 时，再从共享脑洞题库随机取最多 5 条。候选题和“优先从候选题提问、尽量保持题干原文、不透露题库”的规则会写入系统提示，由模型结合对话和简历决定当轮提问。题库读取失败不会阻塞面试对话。

请求示例：

```json
{
  "position": "Web前端工程师",
  "difficulty": "中",
  "stressMode": false,
  "brainTeaser": false,
  "resumeText": "张小明，Web 前端工程师，熟悉 React 和 Next.js……",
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

根据完整面试对话生成五维评分报告，同时生成本次面试的 `strengths`/`weaknesses` 优点与不足概括（模型未提供或为空时按五维得分生成兜底）。`resumeText` 可选，用于让改进建议更贴合候选人的经历，但评分明确只依据面试回答。

可选的 `endedAt`（ISO 时间）用于限定只参考该时间之前的历史面试；可选的 `excludeInterviewId`（面试记录的数字 ID）用于排除当前记录。服务端会查询同一用户、同一岗位/方向、本次结束时间之前（按 `ended_at` 倒序）的最近 3 场同岗位历史面试；Web 前端与 Python 算法方向的记录不会混用。没有同方向历史时不生成历史对比，也不在报告中体现对比；历史不足 3 场时使用已有的同方向记录。日期、岗位、难度、五维得分和当时的反馈会作为对比参考。历史对比只用于对比展示，不参与本次五维得分计算。

`feedback` 可能包含空行分段及 `**加粗**`、`__下划线__` 标记，前端会按安全 Markdown 渲染为段落和强调，不会执行 HTML。

请求示例：

```json
{
  "position": "Web前端工程师",
  "resumeText": "张小明，Web 前端工程师，熟悉 React 和 Next.js……",
  "endedAt": "2026-12-16T10:20:00.000Z",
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
| `feedback` | 详细改进建议，可含分段、加粗和下划线标记 |
| `strengths` | 本次面试优点概括，字符串数组 |
| `weaknesses` | 本次面试不足概括，字符串数组 |
| `historyComparison` | 可选；存在同岗位历史面试时返回结构化对比（`summary`、`improvements`、`weaknesses`、`comparedCount`、`comparedInterviews`） |

`strengths`/`weaknesses` 缺失或为空时由五维得分生成兜底，不会改变五维分数和综合得分。`historyComparison` 只在存在同岗位可用历史面试时返回；其 `improvements`/`weaknesses` 为字符串数组，`comparedInterviews` 每项包含 `id`、`endedAt`、`position`、`difficulty`、`totalScore`。

读取历史记录时，服务端会按当前岗位重新查询同岗位最近 3 次历史并重建历史对比：旧对比中混入的其他岗位记录会被剔除，没有同岗位历史时不返回该字段。旧记录中无换行、无 Markdown 的单段反馈会在展示时自动分段，并加粗小标题、放大关键词字号。

综合得分按目标岗位的评估权重计算：

- **Web 前端工程师**：专业知识水平 30%、专业技能经验 30%、语言表达与沟通 15%、逻辑思维 15%、岗位适配度 10%。
- **Python 算法工程师**：专业知识水平 30%、专业技能经验 20%、语言表达与沟通 10%、逻辑思维 25%、岗位适配度 15%。

每个岗位的评估重点和五维评分细则定义在 `shared/interview-config.js` 的 `POSITION_EVALUATIONS` 中，并会在配置页和面试报告中展示。

### `POST /api/plan`（需登录）

根据岗位、完整面试对话和可选评分报告生成个性化提升方案。`resumeText` 可选，用于补充更贴合候选人经历的学习建议；`report` 可选，传入时会先用 `validateInterviewReport` 校验五维分数、feedback、本次 `strengths`/`weaknesses` 与可选历史对比，但生成提升方案时只使用真实维度得分、岗位权重、feedback、本次优缺点概括与按“加权失分 =（100 - 得分）× 岗位权重”计算的关注优先级。提升方案不参考历史面试，也不会生成“与过往面试对比”章节。不传 `report` 时兼容旧调用，只依据面试对话、岗位标准、简历背景生成。

方案以 Markdown 字符串返回，前端按标题、段落、列表、引用、代码和行内强调渲染；`**加粗**`、`__下划线__`、`==略大字号强调==` 分别用于强调关键词、重要理论和最需记住的建议。方案仍保存在 `interview_sessions.improvement_plan` 中；本次优缺点概括保存在 `interview_sessions.report_analysis`，报告的历史面试对比保存在 `interview_sessions.history_comparison` 中，`npm run db:init` 会幂等补齐这两列。已生成的旧方案保留原文并同样按 Markdown 渲染，页面提供“重新生成”按钮使用包含评分依据的新提示词。

请求示例：

```json
{
  "position": "Python算法工程师",
  "resumeText": "……",
  "report": {
    "knowledge": 80,
    "experience": 75,
    "communication": 70,
    "logic": 65,
    "match": 60,
    "feedback": "回答思路清晰，项目细节和量化结果还可以补充。"
  },
  "messages": [
    { "role": "assistant", "content": "请说明 Python 中装饰器和生成器的区别。" },
    { "role": "user", "content": "装饰器用于包装函数或类以复用逻辑，生成器按需产生数据并节省内存。" }
  ]
}
```

响应示例：

```json
{
  "plan": "## 本场整体诊断\n……\n\n### 1. **薄弱点**：……\n- __判断依据__：……\n- ==最需记住的建议==：……"
}
```

`report` 的五维字段与 `/api/report` 返回的报告一致，都是 0–100 的整数分数；`totalScore` 由服务端重新计算，可不传；`report.strengths`/`weaknesses` 会作为本次优缺点概括供提升方案参考，提升方案不参考历史面试。

## 数据存储说明

- 用户账号与会话保存在 MySQL 的 `users`、`auth_sessions` 表中。
- 当前简历的文件保存在 `backend/uploads/resumes/`，数据库 `resumes` 表只保存文件名、私有存储路径、MIME 类型、文件大小、解析文本和当前标记。
- 已完成的面试会保存到 MySQL 的 `interview_sessions` 和 `interview_messages` 表：包括岗位、难度与模式、问答、报告（五维分数与 feedback）、报告优缺点分析（`report_analysis`）、历史面试对比（`history_comparison`）、提升方案、简历名称与文本快照、起止时间。报告中的历史对比参考本次之前同岗位/同方向最近三次历史面试（不含本次；没有同方向历史则不生成对比），仅用于对比和复盘展示，不改变本次评分；“提升报告”页面读取同一记录来展示评分或提升方案。
- 收藏题保存在 MySQL 的 `favorites` 表中，按用户隔离并按规范化题目去重；记录题目文本、岗位、来源面试/消息以及收藏时的答案快照（`answer`、`scoring`、`answer_source`、题库标签等），不依赖浏览器本地存储。读取时同样清洗题目前置问候语。
- 三份题库的整理结果保存在 `backend/data/question-banks/*.json`（共 838 题），通过 `npm run db:seed-questions` 写入 MySQL 的 `question_bank` 表；前端、Python、脑洞题库分别以 `frontend`、`python`、`brainteaser` 标记。
- 收藏题读取时优先用岗位方向题库和共享脑洞题库的标准答案；未命中题库时使用收藏时保存的答案/答题思路，旧收藏缺少答案时再从来源面试消息的 `answer_outline` 回填。
- 岗位本地知识库保存在 `backend/data/knowledge-base/` 的 Markdown 文件中，面试、报告和提升方案请求会按岗位和近期对话内容检索并注入提示词；这些知识块只作为参考，不被当作候选人的回答。
- PDF 导出完全在浏览器端完成，导出的 A4 PDF 由页面内容截图分页生成，不会上传数据到额外服务。
- 面试进行中的对话、报告、提升方案和当前步骤仍保存在 React 内存状态中；刷新页面后会保持登录，但未完成的面试不会恢复，也不会生成历史记录。完成面试并生成报告后才会写入历史。
- 本轮使用的简历会在进入面试时固定为当前页面内存中的快照，随面试对话、报告和提升方案请求发送；刷新页面后需要重新读取并选择简历。
- 笔记按条保存在 localStorage 的 `interview-notes-v2` 键中（包含每条笔记的富文本 HTML、标题、创建/更新时间以及当前选中的笔记 id）；旧版单篇笔记（`interview-notes-html`）在首次读取时会自动迁移为一条笔记。文字颜色、字号、高亮和列表起始编号保存在富文本 HTML 中（列表起始编号使用 `data-list-start`）；插入的本地图片会被压缩并以 data URL 内嵌在同一份 HTML 中（支持 PNG/JPG/WebP/GIF，输入文件不超过 15 MB，GIF 保留动画但不超过 750 KB）。
- 排行榜记录保存在 localStorage 的 `interview-leaderboard` 键中。
- 排行榜每场成绩包含昵称、岗位、综合得分和日期。
- 笔记内容会在浏览器端保存，不会上传到服务端。

## 说明与限制

- 登录/注册现在由服务端校验并写入 MySQL，不再是与后端无关的演示逻辑。
- `testuser` / `TestPass123!` 是通过 `npm run db:seed-test` 创建的本地演示账号，仅用于本地验证，部署前应删除或改密。
- 注册后的昵称即登录账号，当前版本不支持修改昵称和找回密码。
- 微信登录、QQ 登录、忘记密码按钮仍为演示提示，尚未接入第三方服务。
- 简历目前支持图片、`.doc`/`.docx`、PDF 的解析，以及手动录入和修改文字；每个用户只保留一份当前简历，上传新简历或保存手动文本会替换旧内容，不保留历史版本。
- 图片和扫描版 PDF 依赖 OCR，识别速度、准确率受图片清晰度和排版影响；扫描版 PDF 目前只对前 3 页做 OCR，加密或损坏的文档无法解析，也可以改用手动录入。
- 简历文件保存在本机文件系统，未实现病毒扫描、对象存储或多机共享；公开部署时应补充安全扫描、访问控制和备份策略。
- 题库为固定资料导入，候选题由数据库按岗位筛选后写入模型提示，模型必须完整保留候选题原题干（可追加个性化追问），但仍可能自行提出题库外的新问题；题库更新需要修改 `backend/data/question-banks/*.json` 后重新执行 `npm run db:seed-questions`，当前没有后台题库管理界面。
- 本地知识库采用 Markdown 分块 + 关键词/中文双字评分的轻量检索，不使用向量数据库或嵌入模型；面试和报告会参考检索到的知识块，但不能保证每次命中最相关的内容。
- 收藏题和面试记录中题目的标准答案均按规范化题干的包含关系匹配；如果 AI 把题目大幅改写、拆成多句或未使用题库原题，可能无法匹配到标准答案，此时收藏题会使用收藏时保存的答案/答题思路（若已有）；面试记录在有 DeepSeek API key 时可按需生成并缓存“答题思路”，未生成且未保存时显示暂未匹配。读取和收藏时会去除题目前置问候语，但不会改写题目正文。
- 题库由 Word 文档自动整理，原文档中部分代码行的排版粘连会保留，答案内容未逐题人工校对。
- 排行榜和笔记仅保存在当前浏览器；多人使用同一浏览器时会共享这些本地数据。
- 笔记图片会显著占用 localStorage 空间，空间不足时页面会提示自动保存失败；请删除部分图片/笔记，或先导出当前笔记 PDF 后精简内容。浏览器隐私模式或禁用本地存储时也无法保存。
- 面试记录和收藏题保存在当前连接的 MySQL 数据库中；切换浏览器或设备时，只要连接同一个数据库并登录同一账号，就可以查看自己的历史记录、报告、提升报告和收藏题。
- 语音识别依赖浏览器实现，部分浏览器可能不支持，建议使用 Chrome 或 Edge。
- 单题语音识别依赖网络服务，麦克风权限被拒绝或无网络时可能无法使用。
- 全英文面试模式作用于面试问答与语音交互；评分报告和提升方案仍使用中文生成。
- 面试记录只在报告成功生成后保存；如果保存失败，页面会显示提示并允许重试。历史记录目前不支持单条删除或全文搜索，但可按 Web 前端 / Python 算法方向切换查看；需要备份时可使用页面上的“导出 PDF”。
- 收藏题目前不支持标签或关键词搜索，但可按 Web 前端 / Python 算法方向切换查看；同一用户重复收藏相同题目会自动去重。
- PDF 由浏览器端分页生成，内容为页面截图；页面中的文字在 PDF 中不可选中，浏览器端生成大量内容时可能需要等待数秒。导出失败时页面会显示错误提示。
- 岗位、题型、评估权重、难度、轮数、限时和评分维度集中在 `shared/interview-config.js` 中；面试官与报告使用的 DeepSeek 模型名在 `backend/lib/deepseek.js` 中配置；岗位知识库位于 `backend/data/knowledge-base/`。
