import { POST as handlePost } from "../../../../backend/handlers/auth/login";

export const runtime = "nodejs";

export async function POST(request) {
  return handlePost(request);
}
