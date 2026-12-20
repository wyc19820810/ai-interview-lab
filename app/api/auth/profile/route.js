import { PATCH as handlePatch } from "../../../../backend/handlers/auth/profile";

export const runtime = "nodejs";

export async function PATCH(request) {
  return handlePatch(request);
}
