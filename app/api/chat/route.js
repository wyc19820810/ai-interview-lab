import { POST as handlePost } from "../../../backend/handlers/chat";

export const runtime = "nodejs";

export async function POST(request) {
  return handlePost(request);
}
