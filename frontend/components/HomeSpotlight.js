"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * 首页的鼠标反色圆：白色圆形以 difference 模式叠在页面最上层。
 * 浅色区域（背景、白色按钮）因此变暗，深色内容（文字、黑色按钮）因此变亮。
 */
export default function HomeSpotlight() {
  const [mounted, setMounted] = useState(false);
  const circleRef = useRef(null);
  const frameRef = useRef(null);
  const pointRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return undefined;

    const hide = () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      if (circleRef.current) {
        circleRef.current.dataset.visible = "false";
      }
    };

    const handlePointerMove = (event) => {
      if (event.pointerType !== "mouse") return;

      pointRef.current = { x: event.clientX, y: event.clientY };
      if (frameRef.current !== null) return;

      frameRef.current = window.requestAnimationFrame(() => {
        frameRef.current = null;
        const circle = circleRef.current;
        if (!circle) return;

        const { x, y } = pointRef.current;
        circle.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
        circle.dataset.visible = "true";
      });
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);

    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
    };
  }, [mounted]);

  if (!mounted) return null;

  return createPortal(
    <div
      ref={circleRef}
      className="home-spotlight"
      data-visible="false"
      aria-hidden="true"
    />,
    document.body
  );
}
