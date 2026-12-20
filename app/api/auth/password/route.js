import { PATCH as handlePatch } from "../../../../backend/handlers/auth/password";

export const runtime = "nodejs";

export async function PATCH(request) {
  return handlePatch(request);
}
