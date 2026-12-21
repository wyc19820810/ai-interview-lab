"use client";

const STRESS_PHOTOS = [
  "/interviewers/interviewer1_cut.webp",
  "/interviewers/interviewer2_cut.webp",
  "/interviewers/interviewer3_cut.webp",
];

const NORMAL_PHOTO = "/interviewers/interviewer_normal_cut.webp";

/**
 * 抽象面试官半身像。
 * - 普通模式：一个 😊 笑脸半身像
 * - 压力面模式：三位真人面试官（透明背景抠图）
 * size: "lg"（语音模式主视觉）| "sm"（文本模式右侧小头像）
 */
export default function InterviewerAvatar({ stressMode, size = "lg" }) {
  if (stressMode) {
    const h = size === "lg" ? 180 : 110;
    return (
      <div
        className={`avatar-row avatar-${size}`}
        aria-label="三位面试官"
        role="img"
        style={{ gap: size === "lg" ? 20 : 10, alignItems: "flex-end" }}
      >
        {STRESS_PHOTOS.map((src, index) => (
          <img
            key={index}
            src={src}
            alt={`面试官 ${index + 1}`}
            style={{
              height: h,
              width: "auto",
              objectFit: "contain",
              objectPosition: "bottom",
              display: "block",
            }}
          />
        ))}
      </div>
    );
  }

  const h = size === "lg" ? 180 : 110;
  return (
    <div
      className={`avatar-row avatar-${size}`}
      aria-label="面试官"
      role="img"
    >
      <img
        src={NORMAL_PHOTO}
        alt="面试官"
        style={{
          height: h,
          width: "auto",
          objectFit: "contain",
          objectPosition: "bottom",
          display: "block",
        }}
      />
    </div>
  );
}
