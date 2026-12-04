export type UserRole = 'client' | 'intervenant' | 'responsable' | 'admin';

export type RequestType = 'course' | 'service' | 'maison' | 'construction';

export type MissionStatus =
  | 'assigned'
  | 'in_progress'
  | 'proof_submitted'
  | 'on_the_way'
  | 'delivered'
  | 'confirmed'
  | 'cancelled';

export type PaymentStatus =
  | 'INITIE'
  | 'ATTENTE_FONDS'
  | 'SEQUESTRE'
  | 'VERSEMENT_ENVOYE'
  | 'ATTENTE_CONFIRMATION'
  | 'CLOTURE'
  | 'LITIGE'
  | 'REMBOURSE';

export interface UserPublic {
  id: number;
  pseudonym: string;
  role: UserRole;
  is_restricted: boolean;
}

export interface AuthUser extends UserPublic {
  name: string;
  otp_verified: boolean;
  intervenant_status?: 'pending' | 'approved' | 'rejected' | null;
}

export interface Offer {
  id: number;
  request_id: number;
  price_xof: number;
  estimated_hours: number;
  message: string;
  status: 'pending' | 'accepted' | 'rejected';
  intervenant: UserPublic;
}

export interface ServiceRequest {
  id: number;
  type: RequestType;
  title: string;
  description: string;
  budget_max_xof: number;
  city: string;
  address_private?: string | null;
  status: 'published' | 'assigned' | 'cancelled';
  payload: Record<string, unknown>;
  client: UserPublic;
  offers?: Offer[];
  mission?: Mission | null;
  created_at: string;
}

export interface MissionStep {
  id: number;
  step_type: string;
  note: string;
  proof_url?: string | null;
  actor: UserPublic;
  created_at: string;
}

export interface ChatMessage {
  id: number;
  mission_id: number;
  body_filtered: string;
  is_blocked: boolean;
  moderation_score: number;
  warning?: string | null;
  sender: UserPublic;
  created_at: string;
}

export interface Payment {
  id: number;
  mission_id: number;
  amount_xof: number;
  status: PaymentStatus;
  psp_reference: string;
  receipt_number?: string | null;
}

export interface Mission {
  id: number;
  request_id: number;
  status: MissionStatus;
  delivery_code_hint?: string | null;
  request?: ServiceRequest;
  client: UserPublic;
  intervenant: UserPublic;
  steps?: MissionStep[];
  payment?: Payment | null;
  created_at: string;
}

export interface ModerationAlert {
  id: number;
  category: string;
  score: number;
  status: 'open' | 'reviewed' | 'dismissed';
  user: UserPublic;
  message_id: number;
  message_preview?: string | null;
  created_at: string;
}

export interface CallTokenResponse {
  token: string;
  livekit_url: string;
  room: string;
  identity?: string;
  expires_in?: number;
  participants?: {
    client?: UserPublic;
    intervenant?: UserPublic;
  };
}

export interface IntervenantProfileEntry {
  id: number;
  user_id: number;
  pseudonym?: string | null;
  specialty: string;
  status: 'pending' | 'approved' | 'rejected';
  review_note?: string | null;
  reviewed_at?: string | null;
  created_at?: string | null;
}

export interface DisputeEntry {
  id: number;
  payment_id: number;
  amount_xof?: number | null;
  payment_status?: PaymentStatus | null;
  reason: string;
  status: 'open' | 'resolved_release' | 'resolved_refund';
  opened_by?: UserPublic | null;
  resolution_note?: string | null;
  created_at?: string | null;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  otp_hint?: string | null;
}
