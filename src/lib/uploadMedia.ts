const ALLOWED_VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export function extractImageFile(data: DataTransfer | null): File | null {
  if (!data) return null;
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  for (const file of Array.from(data.files ?? [])) {
    if (file.type.startsWith("image/")) return file;
  }
  return null;
}

export function isAllowedMedia(file: File): boolean {
  return file.type.startsWith("image/") || ALLOWED_VIDEO_TYPES.has(file.type);
}

function normalizeUploadFile(file: File): { file: File; filename: string } {
  const needsName = !file.name || file.name === "image.png";
  if (!needsName) return { file, filename: file.name };

  const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
  const filename = `pasted-${Date.now()}.${ext}`;
  return {
    file: new File([file], filename, { type: file.type }),
    filename,
  };
}

export async function uploadMediaFile(rawFile: File): Promise<{ url: string; filename: string }> {
  if (!isAllowedMedia(rawFile)) {
    throw new Error("Only images and MP4 or WebM clips are allowed.");
  }
  if (rawFile.size > MAX_UPLOAD_BYTES) {
    throw new Error("File too large (max 10 MB).");
  }

  const { file, filename } = normalizeUploadFile(rawFile);
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/upload", { method: "POST", body: formData });
  const data = (await response.json()) as { url?: string; error?: string };
  if (!response.ok || !data.url) {
    throw new Error(data.error || "Upload failed");
  }

  return { url: data.url, filename };
}
