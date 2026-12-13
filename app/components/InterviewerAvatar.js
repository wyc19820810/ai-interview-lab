"use client";

/**
 * 抽象面试官半身像。
 * - 普通模式：一个 😊 笑脸半身像
 * - 压力面模式：三个 😠 严肃脸半身像并排（三位面试官）
 * size: "lg"（语音模式主视觉）| "sm"（文本模式右侧小头像）
 */
export default function InterviewerAvatar({ stressMode, size = "lg" }) {
  const faces = stressMode ? ["😠", "😠", "😠"] : ["😊"];

  return (
    <div
      className={`avatar-row avatar-${size}`}
      aria-label={stressMode ? "三位面试官" : "面试官"}
      role="img"
    >
      {faces.map((face, index) => (
        <div className="avatar-bust" key={index}>
          <div className="avatar-head">
            <span aria-hidden="true">{face}</span>
          </div>
          <div className="avatar-shoulders" aria-hidden="true" />
        </div>
      ))}
    </div>
  );
}
