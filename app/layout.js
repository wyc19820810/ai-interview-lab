import "../frontend/styles/globals.css";

export const metadata = {
  title: "AI 模拟面试与能力提升平台",
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
