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
      booking_accounts: {
        Row: {
          amount_cents: number
          booking_id: string
          charge_mode: string
          commission_percent: number
          performed: boolean
          rent_cents: number
          updated_at: string
          updated_by: string
        }
        Insert: {
          amount_cents: number
          booking_id: string
          charge_mode?: string
          commission_percent?: number
          performed?: boolean
          rent_cents?: number
          updated_at?: string
          updated_by?: string
        }
        Update: {
          amount_cents?: number
          booking_id?: string
          charge_mode?: string
          commission_percent?: number
          performed?: boolean
          rent_cents?: number
          updated_at?: string
          updated_by?: string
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
          dossier: Json
          updated_at: string
          updated_by: string
          version: number
        }
        Insert: {
          booking_id: string
          dossier?: Json
          updated_at?: string
          updated_by?: string
          version?: number
        }
        Update: {
          booking_id?: string
          dossier?: Json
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
          created_at: string
          id: string
          new_start: string | null
          new_status: string | null
          old_start: string | null
          old_status: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_name: string
          booking_id: string
          created_at?: string
          id?: string
          new_start?: string | null
          new_status?: string | null
          old_start?: string | null
          old_status?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string
          booking_id?: string
          created_at?: string
          id?: string
          new_start?: string | null
          new_status?: string | null
          old_start?: string | null
          old_status?: string | null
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
          address: string
          birth_date: string
          calendar_event_id: string | null
          cancellation_fee_cents: number
          cancelled_at: string | null
          care: string
          change_original_start: string | null
          checkout_session_id: string | null
          created_at: string
          deposit_paid_cents: number
          email: string | null
          ends_at: string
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
          payment_environment: string | null
          phone: string
          practitioner: string
          referral: string
          referral_other: string | null
          reschedule_count: number
          rescheduled_at: string | null
          starts_at: string
          status: string
          terms_accepted_at: string | null
        }
        Insert: {
          address: string
          birth_date: string
          calendar_event_id?: string | null
          cancellation_fee_cents?: number
          cancelled_at?: string | null
          care: string
          change_original_start?: string | null
          checkout_session_id?: string | null
          created_at?: string
          deposit_paid_cents?: number
          email?: string | null
          ends_at: string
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
          payment_environment?: string | null
          phone: string
          practitioner: string
          referral: string
          referral_other?: string | null
          reschedule_count?: number
          rescheduled_at?: string | null
          starts_at: string
          status?: string
          terms_accepted_at?: string | null
        }
        Update: {
          address?: string
          birth_date?: string
          calendar_event_id?: string | null
          cancellation_fee_cents?: number
          cancelled_at?: string | null
          care?: string
          change_original_start?: string | null
          checkout_session_id?: string | null
          created_at?: string
          deposit_paid_cents?: number
          email?: string | null
          ends_at?: string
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
          payment_environment?: string | null
          phone?: string
          practitioner?: string
          referral?: string
          referral_other?: string | null
          reschedule_count?: number
          rescheduled_at?: string | null
          starts_at?: string
          status?: string
          terms_accepted_at?: string | null
        }
        Relationships: []
      }
      opening_hours: {
        Row: {
          close_time: string
          is_open: boolean
          open_time: string
          updated_at: string
          weekday: number
        }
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
      team_members: {
        Row: {
          active: boolean
          created_at: string
          display_name: string
          email: string
          id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          display_name: string
          email: string
          id?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          updated_at?: string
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
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      can_access_booking: { Args: { _booking_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_team_member: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin"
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
      app_role: ["admin"],
    },
  },
} as const
