import { authService } from "./auth";

export interface OrganizerRegistrationInvitation {
  id: number;
  email: string;
  invited_by?: number;
  status: string;
  expires_at: string;
  accepted_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SendOrganizerInvitationResponse {
  message: string;
  data?: OrganizerRegistrationInvitation;
}

export interface ValidateOrganizerInvitationData {
  email: string;
  expires_at: string;
  status: string;
}

export interface ValidateOrganizerInvitationResponse {
  message: string;
  data?: ValidateOrganizerInvitationData;
}

export interface AcceptOrganizerInvitationPayload {
  token: string;
  nama_organizer: string;
  slug: string;
  password: string;
  no_hp?: string | null;
  alamat?: string | null;
  deskripsi?: string | null;
}

export interface AcceptOrganizerInvitationResponse {
  message: string;
  data: {
    user: {
      id: number;
      nama: string;
      email: string;
      role: string;
    };
    organizer: {
      id: number;
      nama_organizer: string;
      slug: string;
      status: string;
    };
    membership: {
      role: string;
      status: string;
    };
  };
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api";

export const organizerInvitationService = {
  async sendInvitation(email: string): Promise<SendOrganizerInvitationResponse> {
    const res = await authService.authFetch(
      `${API_BASE_URL}/organizer-registration-invitations`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        data.message || "Failed to send organizer registration invitation"
      );
    }

    return data as SendOrganizerInvitationResponse;
  },

  async validateInvitation(
    token: string
  ): Promise<ValidateOrganizerInvitationResponse> {
    const res = await fetch(
      `${API_BASE_URL}/organizer-registration-invitations/validate?token=${encodeURIComponent(
        token.trim()
      )}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        data.message || "Invitation link is invalid or has expired"
      );
    }

    return data as ValidateOrganizerInvitationResponse;
  },

  async acceptInvitation(
    payload: AcceptOrganizerInvitationPayload
  ): Promise<AcceptOrganizerInvitationResponse> {
    const res = await fetch(
      `${API_BASE_URL}/organizer-registration-invitations/accept`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        data.message || "Failed to complete organizer registration"
      );
    }

    return data as AcceptOrganizerInvitationResponse;
  },
};
