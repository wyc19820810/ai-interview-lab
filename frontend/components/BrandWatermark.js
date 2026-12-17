/* 全局品牌水印：面衡·InterGauge
   浅色界面用黑色文字，暗黑界面（压力面）用白色文字 */
"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export default function BrandWatermark() {
  const pathname = usePathname();
  const [dark, setDark] = useState(false);
  const [hidden, setHidden] = useState(
    pathname.startsWith("/watermark-preview")
  );
  const [isWelcome, setIsWelcome] = useState(false);

  useEffect(() => {
    // 预览展示页自身已模拟各界面水印，隐藏全局水印避免重复
    if (pathname.startsWith("/watermark-preview")) {
      setHidden(true);
      return;
    }

    setHidden(false);
    const check = () => {
      setDark(Boolean(document.querySelector(".interview-dark")));
      setIsWelcome(
        pathname === "/" && Boolean(document.querySelector("[data-welcome-screen]"))
      );
    };
    check();

    const observer = new MutationObserver(check);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, [pathname]);

  if (hidden) return null;

  const iconSize = isWelcome ? 44 : 26;
  const fontSize = isWelcome ? 18 : 12;
  const gap = isWelcome ? 10 : 7;

  return (
    <div
      aria-hidden="true"
      className="brand-watermark"
      style={{
        position: "fixed",
        top: 16,
        left: 16,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        gap,
        pointerEvents: "none",
        userSelect: "none",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/intergauge-logo.jpg"
        alt=""
        style={{
          width: iconSize,
          height: iconSize,
          borderRadius: "50%",
          objectFit: "cover",
          display: "block",
          opacity: 0.4,
        }}
      />
      <span
        style={{
          fontSize,
          fontWeight: 700,
          letterSpacing: "0.3px",
          color: dark ? "#ffffff" : "#111111",
          opacity: 0.6,
          whiteSpace: "nowrap",
        }}
      >
        面衡·InterGauge
      </span>
    </div>
  );
}
