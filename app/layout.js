import "../frontend/styles/globals.css";
import BrandWatermark from "../frontend/components/BrandWatermark";
import HomeIntroSplash from "../frontend/components/HomeIntroSplash";

export const metadata = {
  title: "AI 模拟面试与能力提升平台",
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>
        {children}
        <BrandWatermark />
        <HomeIntroSplash />
      </body>
    </html>
  );
}
