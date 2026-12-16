import { existsSync } from "node:fs";
import path from "node:path";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { createWorker } from "tesseract.js";
import WordExtractor from "word-extractor";
import { MAX_RESUME_TEXT_LENGTH } from "../../shared/resume-config";

const OCR_LANG_PATH = path.join(process.cwd(), "backend", "ocr-data");
const OCR_LANGUAGES = ["chi_sim", "eng"];
const MIN_PDF_TEXT_LENGTH = 60;
const PDF_OCR_PAGE_LIMIT = 3;
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".bmp"]);

export class ResumeParseError extends Error {
  constructor(message) {
    super(message);
    this.name = "ResumeParseError";
  }
}

function normalizeText(value) {
  return String(value || "")
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/^-- \d+ of \d+ --\s*$/gm, "")
    .replace(/[ \t]+/g, " ")
    .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function limitText(text) {
  return normalizeText(text).slice(0, MAX_RESUME_TEXT_LENGTH).trimEnd();
}

function ensureOcrData() {
  const missing = OCR_LANGUAGES.filter(
    (language) =>
      !existsSync(path.join(OCR_LANG_PATH, `${language}.traineddata.gz`))
  );

  if (missing.length > 0) {
    throw new ResumeParseError(
      "服务器未配置 OCR 语言数据，暂时无法识别图片或扫描版 PDF。"
    );
  }
}

async function recognizeImage(image) {
  ensureOcrData();

  let worker;

  try {
    worker = await createWorker(OCR_LANGUAGES, 1, {
      langPath: OCR_LANG_PATH,
      gzip: true,
      cacheMethod: "none",
      logger: () => {},
    });

    const result = await worker.recognize(image);
    return result?.data?.text || "";
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch (error) {
        // 忽略 worker 回收失败
      }
    }
  }
}

async function extractPdfText(buffer) {
  const parser = new PDFParse({ data: buffer });

  try {
    const result = await parser.getText();
    const text = normalizeText(result?.text);

    if (text.length >= MIN_PDF_TEXT_LENGTH) {
      return text;
    }

    ensureOcrData();

    let screenshot;

    try {
      screenshot = await parser.getScreenshot({
        scale: 1.5,
        first: PDF_OCR_PAGE_LIMIT,
        imageBuffer: true,
        imageDataUrl: false,
      });
    } catch (error) {
      return text;
    }

    const pages = Array.isArray(screenshot?.pages) ? screenshot.pages : [];
    const ocrParts = [];

    for (const page of pages) {
      if (!page?.data) {
        continue;
      }

      const pageText = normalizeText(await recognizeImage(page.data));

      if (pageText) {
        ocrParts.push(pageText);
      }
    }

    return [text, ...ocrParts].filter(Boolean).join("\n\n");
  } finally {
    try {
      await parser.destroy();
    } catch (error) {
      // 忽略释放失败
    }
  }
}

async function extractDocxText(buffer) {
  try {
    const result = await mammoth.extractRawText({ buffer });
    const text = normalizeText(result?.value);

    if (text) {
      return text;
    }
  } catch (error) {
    // 交给 word-extractor 再试一次
  }

  const extractor = new WordExtractor();
  const document = await extractor.extract(buffer);
  return normalizeText(document.getBody());
}

async function extractDocText(buffer) {
  const extractor = new WordExtractor();
  const document = await extractor.extract(buffer);
  return normalizeText(document.getBody());
}

export async function parseResumeBuffer(buffer, extension) {
  const normalizedExtension = String(extension || "").toLowerCase();
  let text;

  try {
    if (normalizedExtension === ".pdf") {
      text = await extractPdfText(buffer);
    } else if (normalizedExtension === ".docx") {
      text = await extractDocxText(buffer);
    } else if (normalizedExtension === ".doc") {
      text = await extractDocText(buffer);
    } else if (IMAGE_EXTENSIONS.has(normalizedExtension)) {
      text = await recognizeImage(buffer);
    } else {
      throw new ResumeParseError("仅支持 PDF、Word 或图片文件。");
    }
  } catch (error) {
    if (error instanceof ResumeParseError) {
      throw error;
    }

    console.error("解析简历失败：", error);
    throw new ResumeParseError(
      "简历解析失败，请确认文件没有损坏或加密后重试。"
    );
  }

  const normalized = limitText(text);

  if (!normalized) {
    throw new ResumeParseError(
      "没有从简历中识别出文字，请换一份清晰的文件，或直接手动录入简历文本。"
    );
  }

  return normalized;
}
