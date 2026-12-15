import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

import { isAuthorizedDraftRequest } from "@/lib/drafts";
import { mediaUrl } from "@/lib/media";
import { storeMedia } from "@/lib/media-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export async function POST(request: NextRequest) {
  if (!isAuthorizedDraftRequest(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) {
    return NextResponse.json({ error: "File too large (max 10 MB)." }, { status: 413 });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "Expected multipart form data with a file field." }, { status: 400 });
  }
  if (!(file instanceof File)) return NextResponse.json({ error: "No file received." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "File too large (max 10 MB)." }, { status: 413 });

  try {
    const media = await storeMedia(file.name, Buffer.from(await file.arrayBuffer()));
    revalidatePath("/admin/media");
    return NextResponse.json({ success: true, id: media.id, url: mediaUrl(media.id, media.mimeType) }, { status: 201 });
  } catch (error) {
    console.error("Draft media upload failed:", error);
    return NextResponse.json({ error: "Not a supported image or clip." }, { status: 415 });
  }
}
