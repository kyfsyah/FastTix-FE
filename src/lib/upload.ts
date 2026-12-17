import { authService } from "./auth";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
  validatePhotoFile,
} from "./photoValidation";

export {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
  validatePhotoFile,
};

export type UploadPhotoTarget =
  | "event-photo"
  | "organizer-photo"
  | "band-photo"
  | "singer-photo";

export interface UploadPhotoResponse {
  message: string;
  file_name: string;
  bucket: string;
  url: string;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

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
