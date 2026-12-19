export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_service_state: {
        Row: {
          blocked: boolean
          id: string
          message: string | null
          status: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          id: string
          message?: string | null
          status?: number | null
          updated_at?: string
        }
        Update: {
          blocked?: boolean
          id?: string
          message?: string | null
          status?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      availability_source_errors: {
        Row: {
          created_at: string
          id: string
          motif: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          motif: string
          source: string
        }
        Update: {
          created_at?: string
          id?: string
          motif?: string
          source?: string
        }
        Relationships: []
      }
      availability_windows: {
        Row: {
          active: boolean
          created_at: string
          ends: string
          exception_date: string | null
          id: string
          kind: string
          member_id: string
          sectors: string[]
          starts: string
          weekday: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          ends: string
          exception_date?: string | null
          id?: string
          kind: string
          member_id: string
          sectors?: string[]
          starts: string
          weekday?: number | null
        }
        Update: {
          active?: boolean
          created_at?: string
          ends?: string
          exception_date?: string | null
          id?: string
          kind?: string
          member_id?: string
          sectors?: string[]
          starts?: string
          weekday?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "availability_windows_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_accounts: {
        Row: {
          amount_cents: number
          booking_id: string
          care_location: string | null
          charge_mode: string
          collected_by_sophie: boolean
          commission_percent: number
          parking_cents: number
          payment_method: string | null
          performed: boolean
          rent_cents: number
          updated_at: string
          updated_by: string
          validation_status: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          booking_id: string
          care_location?: string | null
          charge_mode?: string
          collected_by_sophie?: boolean
          commission_percent?: number
          parking_cents?: number
          payment_method?: string | null
          performed?: boolean
          rent_cents?: number
          updated_at?: string
          updated_by?: string
          validation_status?: string | null
        }
        Update: {
          amount_cents?: number
          booking_id?: string
          care_location?: string | null
          charge_mode?: string
          collected_by_sophie?: boolean
          commission_percent?: number
          parking_cents?: number
          payment_method?: string | null
          performed?: boolean
          rent_cents?: number
          updated_at?: string
          updated_by?: string
          validation_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_accounts_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_anamneses: {
        Row: {
          booking_id: string
          dossier: NonNullable<Json>
          updated_at: string
          updated_by: string
          version: number
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          dossier?: NonNullable<Json>
          updated_at?: string
          updated_by?: string
          version?: number
        }
        Update: {
          booking_id?: string
          dossier?: NonNullable<Json>
          updated_at?: string
          updated_by?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_anamneses_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_history: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string
          booking_id: string
          change_reason: string | null
          created_at: string
          id: string
          new_practitioner: string | null
          new_start: string | null
          new_status: string | null
          old_practitioner: string | null
          old_start: string | null
          old_status: string | null
          purged_at: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_name: string
          booking_id: string
          change_reason?: string | null
          created_at?: string
          id?: string
          new_practitioner?: string | null
          new_start?: string | null
          new_status?: string | null
          old_practitioner?: string | null
          old_start?: string | null
          old_status?: string | null
          purged_at?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string
          booking_id?: string
          change_reason?: string | null
          created_at?: string
          id?: string
          new_practitioner?: string | null
          new_start?: string | null
          new_status?: string | null
          old_practitioner?: string | null
          old_start?: string | null
          old_status?: string | null
          purged_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_history_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          access_notes: string | null
          address: string
          admin_override: boolean
          availability_id: string | null
          birth_date: string
          calendar_event_id: string | null
          cancellation_fee_cents: number
          cancelled_at: string | null
          care: string
          change_original_practitioner: string | null
          change_original_start: string | null
          change_reason: string | null
          checkout_session_id: string | null
          created_at: string
          deposit_paid_cents: number
          email: string | null
          ends_at: string
          extra_emails: string[]
          first_name: string
          id: string
          last_actor_id: string | null
          last_actor_name: string | null
          last_name: string
          location: string
          management_token_hash: string | null
          medical_deadline: string | null
          notes: string | null
          operation_id: string | null
          origin: string | null
          patient_id: string | null
          payment_environment: string | null
          phone: string
          practitioner: string
          practitioner_key: string | null
          purged_at: string | null
          referral: string
          referral_other: string | null
          reschedule_count: number
          rescheduled_at: string | null
          reserved_window: unknown
          sector: string | null
          starts_at: string
          status: string
          terms_accepted_at: string | null
          initial_booking_dossier: Json | null
        }
        ComputedFields: "initial_booking_dossier"
        Insert: {
          access_notes?: string | null
          address: string
          admin_override?: boolean
          availability_id?: string | null
          birth_date: string
          calendar_event_id?: string | null
          cancellation_fee_cents?: number
          cancelled_at?: string | null
          care: string
          change_original_practitioner?: string | null
          change_original_start?: string | null
          change_reason?: string | null
          checkout_session_id?: string | null
          created_at?: string
          deposit_paid_cents?: number
          email?: string | null
          ends_at: string
          extra_emails?: string[]
          first_name: string
          id?: string
          last_actor_id?: string | null
          last_actor_name?: string | null
          last_name: string
          location: string
          management_token_hash?: string | null
          medical_deadline?: string | null
          notes?: string | null
          operation_id?: string | null
          origin?: string | null
          patient_id?: string | null
          payment_environment?: string | null
          phone: string
          practitioner: string
          practitioner_key?: string | null
          purged_at?: string | null
          referral: string
          referral_other?: string | null
          reschedule_count?: number
          rescheduled_at?: string | null
          reserved_window?: unknown
          sector?: string | null
          starts_at: string
          status?: string
          terms_accepted_at?: string | null
        }
        Update: {
          access_notes?: string | null
          address?: string
          admin_override?: boolean
          availability_id?: string | null
          birth_date?: string
          calendar_event_id?: string | null
          cancellation_fee_cents?: number
          cancelled_at?: string | null
          care?: string
          change_original_practitioner?: string | null
          change_original_start?: string | null
          change_reason?: string | null
          checkout_session_id?: string | null
          created_at?: string
          deposit_paid_cents?: number
          email?: string | null
          ends_at?: string
          extra_emails?: string[]
          first_name?: string
          id?: string
          last_actor_id?: string | null
          last_actor_name?: string | null
          last_name?: string
          location?: string
          management_token_hash?: string | null
          medical_deadline?: string | null
          notes?: string | null
          operation_id?: string | null
          origin?: string | null
          patient_id?: string | null
          payment_environment?: string | null
          phone?: string
          practitioner?: string
          practitioner_key?: string | null
          purged_at?: string | null
          referral?: string
          referral_other?: string | null
          reschedule_count?: number
          rescheduled_at?: string | null
          reserved_window?: unknown
          sector?: string | null
          starts_at?: string
          status?: string
          terms_accepted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_availability_id_fkey"
            columns: ["availability_id"]
            isOneToOne: false
            referencedRelation: "availability_windows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patient_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      cabinet_resources: {
        Row: {
          capacity: number
          id: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          id?: string
        }
        Update: {
          capacity?: number
          id?: string
        }
        Relationships: []
      }
      clinical_revisions: {
        Row: {
          actor_id: string | null
          actor_name: string
          booking_id: string
          dossier: NonNullable<Json>
          id: string
          recorded_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_name: string
          booking_id: string
          dossier: NonNullable<Json>
          id?: string
          recorded_at?: string
          version: number
        }
        Update: {
          actor_id?: string | null
          actor_name?: string
          booking_id?: string
          dossier?: NonNullable<Json>
          id?: string
          recorded_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "clinical_revisions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      clinical_shares: {
        Row: {
          booking_id: string
          consent_at: string
          consent_by: string
          consent_method: string
          consent_obtained: boolean
          created_at: string
          ends_at: string | null
          id: string
          recipient_id: string
          revoked_at: string | null
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          consent_at: string
          consent_by?: string
          consent_method: string
          consent_obtained?: boolean
          created_at?: string
          ends_at?: string | null
          id?: string
          recipient_id: string
          revoked_at?: string | null
          starts_at: string
        }
        Update: {
          booking_id?: string
          consent_at?: string
          consent_by?: string
          consent_method?: string
          consent_obtained?: boolean
          created_at?: string
          ends_at?: string | null
          id?: string
          recipient_id?: string
          revoked_at?: string | null
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinical_shares_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      dossier_audit: {
        Row: {
          action: string
          actor_id: string
          actor_name: string
          booking_id: string | null
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          actor_name: string
          booking_id?: string | null
          created_at?: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string
          actor_name?: string
          booking_id?: string | null
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dossier_audit_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      opening_hours: {
        Row: {
          close_time: string
          is_open: boolean
          open_time: string
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          close_time?: string
          is_open?: boolean
          open_time?: string
          updated_at?: string
          weekday: number
        }
        Update: {
          close_time?: string
          is_open?: boolean
          open_time?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: []
      }
      patient_document_links: {
        Row: {
          created_at: string
          document_id: string
          revoked_at: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id: string
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          created_at?: string
          document_id?: string
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_document_links_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "patient_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_documents: {
        Row: {
          booking_id: string
          created_at: string
          created_by: string
          id: string
          kind: string
          number: string
          snapshot: NonNullable<Json>
          storage_path: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          created_by?: string
          id?: string
          kind: string
          number: string
          snapshot: NonNullable<Json>
          storage_path?: string | null
        }
        Update: {
          booking_id?: string
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          number?: string
          snapshot?: NonNullable<Json>
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_documents_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_email_verifications: {
        Row: {
          consumed_at: string | null
          email: string
          expires_at: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          email: string
          expires_at: string
          token_hash: string
        }
        Update: {
          consumed_at?: string | null
          email?: string
          expires_at?: string
          token_hash?: string
        }
        Relationships: []
      }
      patient_identities: {
        Row: {
          created_at: string
          email_key: string
          id: string
          normalized_name: string
          phone_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_key: string
          id?: string
          normalized_name: string
          phone_key: string
        }
        Update: {
          created_at?: string
          email_key?: string
          id?: string
          normalized_name?: string
          phone_key?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          active: boolean
          created_at: string
          display_name: string
          email: string
          id: string
          is_public: boolean
          password_change_required: boolean
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          display_name: string
          email: string
          id?: string
          is_public?: boolean
          password_change_required?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          is_public?: boolean
          password_change_required?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      team_notes: {
        Row: {
          author_id: string
          author_name: string
          body: string
          booking_id: string | null
          created_at: string
          id: string
          note_date: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          author_name: string
          body: string
          booking_id?: string | null
          created_at?: string
          id?: string
          note_date?: string
        }
        Update: {
          author_id?: string
          author_name?: string
          body?: string
          booking_id?: string | null
          created_at?: string
          id?: string
          note_date?: string
        }
        Relationships: []
      }
      team_patient_revisions: {
        Row: {
          actor_id: string | null
          id: string
          patient_id: string
          record: NonNullable<Json>
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          id?: string
          patient_id: string
          record: NonNullable<Json>
          recorded_at?: string
        }
        Update: {
          actor_id?: string | null
          id?: string
          patient_id?: string
          record?: NonNullable<Json>
          recorded_at?: string
        }
        Relationships: []
      }
      team_patients: {
        Row: {
          created_at: string
          created_by: string
          first_name: string
          id: string
          last_name: string
          practitioner: string | null
          record: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          first_name: string
          id?: string
          last_name: string
          practitioner?: string | null
          record: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          first_name?: string
          id?: string
          last_name?: string
          practitioner?: string | null
          record?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      test_payment_access: {
        Row: {
          checkout_session_id: string
          expires_at: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          checkout_session_id: string
          expires_at: string
          token_hash: string
        }
        Update: {
          checkout_session_id?: string
          expires_at?: string
          token_hash?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      append_unique_note: {
        Args: { _addition: string; _existing: string }
        Returns: string
      }
      audit_dossier: {
        Args: { _action: string; _booking_id: string }
        Returns: undefined
      }
      can_access_booking: { Args: { _booking_id: string }; Returns: boolean }
      can_access_clinical: { Args: { _booking_id: string }; Returns: boolean }
      can_access_standalone_photos: {
        Args: { _patient_id: string }
        Returns: boolean
      }
      can_manage_clinical_share: {
        Args: { _booking_id: string }
        Returns: boolean
      }
      create_completed_care: {
        Args: {
          _address: string
          _amount_cents: number
          _birth_date: string
          _email: string
          _ends_at: string
          _first_name: string
          _last_name: string
          _location: string
          _payment_method: string
          _phone: string
          _practitioner: string
          _sector: string
          _starts_at: string
        }
        Returns: string
      }
      find_existing_patient: {
        Args: { _birth: string; _first: string; _last: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      import_calendar_care: {
        Args: {
          _address: string
          _amount_cents: number
          _birth_date: string
          _calendar_event_id: string
          _email: string
          _ends_at: string
          _first_name: string
          _last_name: string
          _location: string
          _payment_method?: string
          _performed: boolean
          _phone: string
          _practitioner: string
          _sector: string
          _starts_at: string
        }
        Returns: string
      }
      import_timetree_booking:
        | {
            Args: {
              _address?: string
              _amount_cents?: number
              _birth_date?: string
              _comments?: string
              _ends_at: string
              _first_name: string
              _last_name: string
              _location: string
              _performed?: boolean
              _practitioner: string
              _referral?: string
              _sector?: string
              _starts_at: string
              _status: string
            }
            Returns: Json
          }
        | {
            Args: {
              _address?: string
              _amount_cents?: number
              _birth_date?: string
              _comments?: string
              _email?: string
              _ends_at: string
              _first_name: string
              _last_name: string
              _location: string
              _performed?: boolean
              _phone?: string
              _practitioner: string
              _referral?: string
              _sector?: string
              _starts_at: string
              _status: string
            }
            Returns: Json
          }
      initial_booking_dossier: {
        Args: {
          b: Omit<
            Database["public"]["Tables"]["bookings"]["Row"],
            Database["public"]["Tables"]["bookings"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      is_team_member: { Args: { _user_id: string }; Returns: boolean }
      normalized_patient_name: {
        Args: { _first: string; _last: string }
        Returns: string
      }
      patient_identity_key: {
        Args: { _birth: string; _first: string; _last: string }
        Returns: string
      }
      prepare_patient_document: {
        Args: {
          _amount: number
          _booking_id: string
          _issuer: Json
          _kind: string
          _method: string
          _parking: number
        }
        Returns: Json
      }
      purge_booking_admin: {
        Args: { _booking_id: string; _reason: string }
        Returns: Json
      }
      purge_booking_history_admin: {
        Args: { _history_id: string; _reason: string }
        Returns: Json
      }
      purge_cancelled_booking: {
        Args: { _booking_id: string; _reason: string }
        Returns: Json
      }
      purge_patient_dossier_admin: {
        Args: { _booking_id: string; _patient_id: string; _reason: string }
        Returns: Json
      }
      read_clinical_dossier: { Args: { _booking_id: string }; Returns: Json }
      read_clinical_revisions: { Args: { _booking_id: string }; Returns: Json }
      record_booking_email_resend: {
        Args: { _booking_id: string }
        Returns: undefined
      }
      requires_initial_password_change: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      set_cabinet_capacity: { Args: { _capacity: number }; Returns: undefined }
      signed_clinical_photo: { Args: { _path: string }; Returns: boolean }
      write_clinical_dossier: {
        Args: { _booking_id: string; _dossier: Json; _version: number }
        Returns: number
      }
    }
    Enums: {
      app_role: "admin" | "responsable" | "praticienne" | "renfort"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "responsable", "praticienne", "renfort"],
    },
  },
} as const
