import { POST as handlePost } from "../../../../backend/handlers/auth/logout";

export const runtime = "nodejs";

export async function POST() {
  return handlePost();
}
