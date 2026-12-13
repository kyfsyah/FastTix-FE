import { authService } from "./auth";

export type UploadPhotoTarget =
  | "event-photo"
  | "organizer-photo"
  | "band-photo"
  | "singer-photo";

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_UPLOAD_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export interface UploadPhotoResponse {
  message: string;
  file_name: string;
  bucket: string;
  url: string;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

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

export const uploadService = {
  async uploadPhoto(
    target: UploadPhotoTarget,
    file: File,
    options?: { organizerId?: number | string }
  ): Promise<UploadPhotoResponse> {
    const validationError = validatePhotoFile(file);
    if (validationError) {
      throw new Error(validationError);
    }

    const formData = new FormData();
    formData.append("file", file);

    if (
      options?.organizerId !== undefined &&
      options.organizerId !== null &&
      String(options.organizerId).trim() !== ""
    ) {
      formData.append("organizer_id", String(options.organizerId).trim());
    }

    const res = await authService.authFetch(
      `${API_BASE_URL}/uploads/${target}`,
      {
        method: "POST",
        body: formData,
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || "Failed to upload image.");
    }

    if (!data?.url || typeof data.url !== "string") {
      throw new Error("Upload succeeded but server did not return an image URL.");
    }

    return data as UploadPhotoResponse;
  },

  uploadEventPhoto(file: File, organizerId?: number | string) {
    return this.uploadPhoto("event-photo", file, { organizerId });
  },

  uploadOrganizerPhoto(file: File, organizerId?: number | string) {
    return this.uploadPhoto("organizer-photo", file, { organizerId });
  },

  uploadBandPhoto(file: File, organizerId?: number | string) {
    return this.uploadPhoto("band-photo", file, { organizerId });
  },

  uploadSingerPhoto(file: File, organizerId?: number | string) {
    return this.uploadPhoto("singer-photo", file, { organizerId });
  },
};
