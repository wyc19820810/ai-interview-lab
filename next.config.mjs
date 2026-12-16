/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: [
    "pdf-parse",
    "mammoth",
    "word-extractor",
    "tesseract.js",
    "pdfjs-dist",
    "@napi-rs/canvas",
  ],
};

export default nextConfig;
