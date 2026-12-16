import {
  clearSessionCookie,
  destroyCurrentSession,
} from "../../../../lib/auth";

export const runtime = "nodejs";

export async function POST() {
  try {
    await destroyCurrentSession();
  } catch (error) {
    console.error("清理登录会话失败：", error);
  }

  try {
    await clearSessionCookie();
  } catch (error) {
    console.error("清除登录 Cookie 失败：", error);
    return Response.json(
      { error: "退出登录失败，请稍后再试。" },
      { status: 503 }
    );
  }

  return Response.json({ ok: true });
}
