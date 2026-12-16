import { requireUser } from "../../../../lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  return Response.json({ user: auth.user });
}
