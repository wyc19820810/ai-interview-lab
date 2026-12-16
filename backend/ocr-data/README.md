# 离线 OCR 语言数据

本目录包含 `tesseract.js` 进行中英文文字识别所需的语言数据，运行时不会访问网络下载模型：

| 文件 | 大小 | SHA-256 |
| --- | ---: | --- |
| `chi_sim.traineddata.gz` | 1,718,768 B | `B8A23F10C7DE500891EB458A8ADC9CC58AB7F242F08B7D149F5E9AEA4AD5DB7C` |
| `eng.traineddata.gz` | 2,952,873 B | `45B4CB346724AC1774F1C36F42F182B887BCDB28EBE63E6FFF90AC41F3FCFF91` |

- 来源：npm 包 `@tesseract.js-data/chi_sim@1.0.0` 与 `@tesseract.js-data/eng@1.0.0` 中的 `4.0.0_best_int/` 文件。
- 上游仓库：`https://github.com/naptha/tessdata`；npm 包标注的许可证为 MIT。
- 文件由 `backend/lib/parse-resume.js` 通过 `tesseract.js@7.0.0` 从本目录加载，参数为 `langPath: backend/ocr-data`、`gzip: true`、`cacheMethod: "none"`。
- 如果升级语言数据，请同时更新上表的文件大小和 SHA-256，并重新测试中文/英文图片与扫描版 PDF 的识别结果。
