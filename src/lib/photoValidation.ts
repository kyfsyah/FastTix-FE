export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_UPLOAD_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export function validatePhotoFile(file: File): string | null {
  if (file.size <= 0) {
    return "Image file cannot be empty.";
  }

  if (
    !ALLOWED_UPLOAD_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_UPLOAD_MIME_TYPES)[number]
    )
  ) {
    return "Invalid image format. Please upload a JPG, PNG, or WebP file.";
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return "Image file must be 5 MB or smaller.";
  }

  return null;
}
