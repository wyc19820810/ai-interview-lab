import { POST as handlePost } from "../../../backend/handlers/report";

export const runtime = "nodejs";

export async function POST(request) {
  return handlePost(request);
}
