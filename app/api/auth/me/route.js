import { GET as handleGet } from "../../../../backend/handlers/auth/me";

export const runtime = "nodejs";

export async function GET() {
  return handleGet();
}
