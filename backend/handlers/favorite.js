import { requireUser } from "../lib/auth";
import { getPool } from "../lib/db";
import {
  noStoreJson,
  parsePositiveInteger,
  serviceError,
} from "../lib/interview-records";

async function getFavoriteId(context) {
  const params = await context?.params;
  return parsePositiveInteger(params?.id);
}

export async function DELETE(_request, context) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  const favoriteId = await getFavoriteId(context);

  if (!favoriteId) {
    return noStoreJson({ error: "无效的收藏编号。" }, { status: 400 });
  }

  try {
    const [result] = await getPool().execute(
      "DELETE FROM favorites WHERE id = ? AND user_id = ?",
      [favoriteId, auth.user.id]
    );

    if (result.affectedRows === 0) {
      return noStoreJson({ error: "收藏题不存在。" }, { status: 404 });
    }

    return noStoreJson({ ok: true });
  } catch (error) {
    return serviceError(error, "取消收藏失败，请稍后再试。");
  }
}
