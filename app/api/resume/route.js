import {
  DELETE as handleDelete,
  GET as handleGet,
  POST as handlePost,
  PUT as handlePut,
} from "../../../backend/handlers/resume";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function GET(request) {
  return handleGet(request);
}

export async function POST(request) {
  return handlePost(request);
}

export async function PUT(request) {
  return handlePut(request);
}

export async function DELETE(request) {
  return handleDelete(request);
}
