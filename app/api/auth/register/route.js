import { POST as handlePost } from "../../../../backend/handlers/auth/register";

export const runtime = "nodejs";

export async function POST(request) {
  return handlePost(request);
}
