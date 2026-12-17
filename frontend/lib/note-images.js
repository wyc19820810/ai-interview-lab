const MAX_IMAGE_INPUT_BYTES = 15 * 1024 * 1024;
const MAX_GIF_BYTES = 750 * 1024;
const MAX_IMAGE_SIDE = 1600;
const MIN_IMAGE_SIDE = 480;
const MAX_DATA_URL_LENGTH = 1_000_000;
const QUALITY_STEPS = [0.86, 0.78, 0.68];

const SUPPORTED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export const NOTE_IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("读取图片失败，请重试。"));
    reader.readAsDataURL(file);
  });
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("无法读取这张图片，请换一张 PNG、JPG、WebP 或 GIF 图片。"));
    };
    image.src = objectUrl;
  });
}

export async function prepareNoteImage(file) {
  if (!file) {
    throw new Error("请选择要插入的图片。");
  }

  if (!SUPPORTED_IMAGE_TYPES.has(file.type)) {
    throw new Error("仅支持 PNG、JPG、WebP、GIF 图片。");
  }

  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    throw new Error("图片不能超过 15 MB，请压缩后再试。");
  }

  // GIF 压缩会丢失动画，保留原始内容并限制体积。
  if (file.type === "image/gif") {
    if (file.size > MAX_GIF_BYTES) {
      throw new Error("GIF 图片过大，请选择不超过 750 KB 的 GIF。");
    }

    const dataUrl = await readFileAsDataUrl(file);

    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      throw new Error("GIF 图片过大，请压缩后再试。");
    }

    return dataUrl;
  }

  const image = await loadImage(file);
  const longestSide = Math.max(image.naturalWidth, image.naturalHeight);

  if (!longestSide) {
    throw new Error("无法读取图片尺寸，请换一张图片。");
  }

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("当前浏览器不支持图片处理。");
  }

  for (let maxSide = MAX_IMAGE_SIDE; maxSide >= MIN_IMAGE_SIDE; maxSide = Math.round(maxSide * 0.8)) {
    const scale = Math.min(1, maxSide / longestSide);
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));

    canvas.width = width;
    canvas.height = height;
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    for (const quality of QUALITY_STEPS) {
      const dataUrl = canvas.toDataURL("image/webp", quality);

      if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
        return dataUrl;
      }
    }
  }

  throw new Error("图片过大，压缩后仍超过可保存大小，请换一张更小的图片。");
}
