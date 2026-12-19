import { POST as handlePost } from "../../../../backend/handlers/resume-generate";

export const runtime = "nodejs";
export const maxDuration = 90;

export async function POST(request) {
  return handlePost(request);
}
