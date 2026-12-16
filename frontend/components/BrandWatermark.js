/* 全局品牌水印：面衡·InterGauge
   浅色界面用黑色文字，暗黑界面（压力面）用白色文字 */
"use client";

import { useEffect, useState } from "react";

export default function BrandWatermark() {
  const [dark, setDark] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    // 预览展示页自身已模拟各界面水印，隐藏全局水印避免重复
    if (window.location.pathname.startsWith("/watermark-preview")) {
      setHidden(true);
      return;
    }

    const check = () => {
      setDark(Boolean(document.querySelector(".interview-dark")));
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
  }, []);

  if (hidden) return null;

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
        gap: 7,
        pointerEvents: "none",
        userSelect: "none",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/intergauge-logo.jpg"
        alt=""
        style={{
          width: 26,
          height: 26,
          borderRadius: "50%",
          objectFit: "cover",
          display: "block",
          opacity: 0.4,
        }}
      />
      <span
        style={{
          fontSize: 12,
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
