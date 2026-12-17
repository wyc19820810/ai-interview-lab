"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const INTRO_DURATION_MS = 2400;

export default function HomeIntroSplash() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(pathname === "/");
  const startedRef = useRef(false);

  useEffect(() => {
    if (pathname !== "/") {
      setVisible(false);
      return;
    }
    if (startedRef.current) return;

    startedRef.current = true;
    setVisible(true);
    const timer = window.setTimeout(
      () => setVisible(false),
      INTRO_DURATION_MS
    );
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (!visible) return null;

  return (
    <div className="home-intro" aria-hidden="true">
      <div className="home-intro-content">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/intergauge-logo.jpg"
          alt=""
          className="home-intro-logo"
        />
        <div className="home-intro-title">面衡·InterGauge</div>
        <div className="home-intro-hero">挖掘你的更多可能</div>
      </div>
    </div>
  );
}
