/* 水印效果展示页：模拟多个界面 + 右上角品牌水印，仅用于预览，不代表最终提交 */
const LOGO = "/brand/intergauge-logo.jpg";

function Watermark({ dark }) {
  return (
    <div style={{
      position: "absolute", top: 16, left: 16, zIndex: 5,
      display: "flex", alignItems: "center", gap: 7,
      pointerEvents: "none", userSelect: "none",
    }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={LOGO} alt="" style={{ width: 26, height: 26, borderRadius: "50%", objectFit: "cover", display: "block", opacity: 0.4 }} />
      <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.3px", color: dark ? "#ffffff" : "#111111", opacity: 0.6, whiteSpace: "nowrap" }}>
        面衡·InterGauge
      </span>
    </div>
  );
}

function Frame({ title, children, dark }) {
  return (
    <div style={{ flex: "1 1 440px", minWidth: 340, maxWidth: 560 }}>
      <p style={{ fontSize: 13, color: "#64748b", margin: "0 0 8px 2px", fontWeight: 600 }}>{title}</p>
      <div style={{
        position: "relative", height: 330, borderRadius: 16, overflow: "hidden",
        border: "1px solid " + (dark ? "#1e293b" : "#e2e8f0"),
        background: dark ? "#0b1020" : "#f8fafc",
        boxShadow: "0 8px 28px rgba(15,23,42,0.08)",
      }}>
        {children}
        <Watermark dark={dark} />
      </div>
    </div>
  );
}

const chip = (bg, color) => ({
  display: "inline-block", padding: "7px 16px", borderRadius: 10,
  background: bg, color, fontWeight: 700, fontSize: 13,
});

export default function WatermarkPreview() {
  return (
    <div style={{ minHeight: "100vh", background: "#eef2f7", padding: "32px 28px 56px", fontFamily: "sans-serif" }}>
      <div style={{ maxWidth: 1240, margin: "0 auto" }}>
        <h1 style={{ fontSize: 24, color: "#0f172a", margin: "0 0 6px" }}>面衡·InterGauge — 水印效果预览</h1>
        <p style={{ fontSize: 13, color: "#64748b", margin: "0 0 28px" }}>
          水印固定显示在每屏右上角，半透明、不遮挡操作。下面是浅色界面与暗黑压力面的效果对比。
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 24 }}>

          {/* 欢迎页 */}
          <Frame title="① 欢迎首页（浅色）">
            <div style={{ padding: "42px 34px", color: "#0f172a" }}>
              <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>挖掘你的更多可能</div>
              <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 26, letterSpacing: 1 }}>Explore your more possibilities</div>
              <div style={{ ...chip("#6d5efc", "#fff"), marginRight: 8 }}>开始面试</div>
              <div style={{ display: "flex", gap: 12, marginTop: 26 }}>
                <div style={{ flex: 1, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: "16px 12px", fontSize: 12, color: "#475569" }}>Web 前端工程师</div>
                <div style={{ flex: 1, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: "16px 12px", fontSize: 12, color: "#475569" }}>Python 算法工程师</div>
              </div>
            </div>
          </Frame>

          {/* 登录页 */}
          <Frame title="② 登录页（浅色）">
            <div style={{ maxWidth: 320, margin: "34px auto", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "22px 24px" }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", marginBottom: 16 }}>登录 / 注册</div>
              <div style={{ height: 34, border: "1px solid #e2e8f0", borderRadius: 8, marginBottom: 10, padding: "8px 10px", fontSize: 11, color: "#94a3b8" }}>请输入昵称</div>
              <div style={{ height: 34, border: "1px solid #e2e8f0", borderRadius: 8, marginBottom: 14, padding: "8px 10px", fontSize: 11, color: "#94a3b8" }}>请输入密码</div>
              <div style={{ ...chip("#6d5efc", "#fff"), textAlign: "center" }}>登 录</div>
            </div>
          </Frame>

          {/* 普通面试间 */}
          <Frame title="③ 面试间 · 普通模式（浅色）">
            <div style={{ padding: "26px 28px", color: "#0f172a" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#64748b", marginBottom: 18 }}>
                <span>Web 前端工程师 · 中等</span><span>剩余 28:36</span>
              </div>
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#eef2ff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30 }}>😊</div>
                <div style={{ flex: 1, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 14, fontSize: 12, color: "#334155", lineHeight: 1.7 }}>
                  请介绍一下你自己，以及你最近做过的一个项目。
                </div>
              </div>
              <div style={{ marginTop: 18, height: 60, border: "1px solid #e2e8f0", borderRadius: 10, padding: 12, fontSize: 11, color: "#94a3b8" }}>输入你的回答…</div>
            </div>
          </Frame>

          {/* 压力面面试间 */}
          <Frame title="④ 面试间 · 压力面（暗黑）" dark>
            <div style={{ padding: "26px 28px", color: "#e2e8f0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#94a3b8", marginBottom: 18 }}>
                <span style={{ color: "#f87171", fontWeight: 700 }}>● 压力面</span><span>剩余 19:02</span>
              </div>
              <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
                {["interviewer1_cut.webp", "interviewer2_cut.webp", "interviewer3_cut.webp"].map((f) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={f} src={"/interviewers/" + f} alt="" style={{ width: 44, height: 56, objectFit: "contain", objectPosition: "top" }} />
                ))}
              </div>
              <div style={{ background: "#131c34", border: "1px solid #1e293b", borderRadius: 12, padding: 14, fontSize: 12, color: "#cbd5e1", lineHeight: 1.7 }}>
                你的项目结果真的有你说的那么好吗？凭什么让我相信？
              </div>
              <div style={{ marginTop: 18, height: 60, background: "#0f172a", border: "1px solid #1e293b", borderRadius: 10, padding: 12, fontSize: 11, color: "#64748b" }}>输入你的回答…</div>
            </div>
          </Frame>

        </div>

        <p style={{ fontSize: 12, color: "#94a3b8", marginTop: 26 }}>
          ※ 此为效果预览，尚未提交到 GitHub。确认后水印会以全局方式接入，覆盖所有界面。
        </p>
      </div>
    </div>
  );
}
