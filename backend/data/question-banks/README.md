# 题库数据

本目录中的 JSON 由以下 Word 文档整理而来，供 `npm run db:seed-questions` 导入 MySQL `question_bank` 表：

- `frontend.json`：`前端热门200题分类速记.docx` 的 196 道原始题，加上 12 道岗位化补充题（项目经历深挖、行为题各 6 道，覆盖基础/进阶/高级），共 208 题。按基础/进阶/高级与题型分类；原“情景模拟题”统一归为“场景题”。
- `python.json`：`Python面试题分类速记.docx`，官方编号 87 题，另收录 5 个文档中漏设标题样式但带完整答案的题目，以及 18 道岗位化补充题（项目经历深挖、行为题、场景题各 6 道），共 110 题。补充题均带 `isExtra: true`，合计 23 道。
- `brainteaser.json`：`面试脑洞题库_含答案与评分.docx`，520 题，包含参考答案要点与 100 分制评分标准。

三个题库合计 838 题。`frontend` 与 `python` 为岗位专属题库，`brainteaser` 由两个面试方向共用。前端/Python 题库覆盖技术知识、项目经历深挖、场景题和行为题；`section`、`category`、`difficulty` 用于选题和展示。

数据字段以 JSON 中的 `questions` 数组为准；`order` 是导入后的全局顺序，`sourceNumber` 是原文档题号，补充题的 `sourceNumber` 为 `null` 且 `isExtra` 为 `true`。

导入前先执行 `npm run db:init` 创建表结构。重复执行导入命令会按 `(bank, question_hash)` 进行幂等更新，并删除各题库中已不存在的旧题。
