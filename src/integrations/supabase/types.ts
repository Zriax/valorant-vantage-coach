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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ai_reports: {
        Row: {
          created_at: string
          id: string
          match_count: number
          model: string
          period_from: string | null
          period_to: string | null
          report: NonNullable<Json>
          stats: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          match_count: number
          model: string
          period_from?: string | null
          period_to?: string | null
          report: NonNullable<Json>
          stats: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          match_count?: number
          model?: string
          period_from?: string | null
          period_to?: string | null
          report?: NonNullable<Json>
          stats?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_conversations: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_conversations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          proposed_plan: Json | null
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          proposed_plan?: Json | null
          role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          proposed_plan?: Json | null
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "coach_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      import_batches: {
        Row: {
          created_at: string
          file_name: string
          file_type: string
          id: string
          imported_rows: number
          skipped_rows: number
          total_rows: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_type: string
          id?: string
          imported_rows?: number
          skipped_rows?: number
          total_rows?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_type?: string
          id?: string
          imported_rows?: number
          skipped_rows?: number
          total_rows?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_batches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          acs: number | null
          adr: number | null
          agent: string
          assists: number
          created_at: string
          deaths: number
          external_id: string | null
          game_mode: string
          headshot_pct: number | null
          id: string
          import_batch_id: string | null
          kd: number | null
          kills: number
          map: string
          notes: string | null
          played_at: string
          result: string
          role: string
          rounds_lost: number | null
          rounds_won: number | null
          source: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acs?: number | null
          adr?: number | null
          agent: string
          assists: number
          created_at?: string
          deaths: number
          external_id?: string | null
          game_mode: string
          headshot_pct?: number | null
          id?: string
          import_batch_id?: string | null
          kd?: never
          kills: number
          map: string
          notes?: string | null
          played_at: string
          result: string
          role: string
          rounds_lost?: number | null
          rounds_won?: number | null
          source?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          acs?: number | null
          adr?: number | null
          agent?: string
          assists?: number
          created_at?: string
          deaths?: number
          external_id?: string | null
          game_mode?: string
          headshot_pct?: number | null
          id?: string
          import_batch_id?: string | null
          kd?: never
          kills?: number
          map?: string
          notes?: string | null
          played_at?: string
          result?: string
          role?: string
          rounds_lost?: number | null
          rounds_won?: number | null
          source?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_import_batch_id_fkey"
            columns: ["import_batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      performance_snapshots: {
        Row: {
          acs: number | null
          adr: number | null
          captured_on: string
          created_at: string
          headshot_pct: number | null
          id: string
          kd: number | null
          matches_played: number | null
          notes: string | null
          rank: string | null
          source: string
          updated_at: string
          user_id: string
          win_rate: number | null
        }
        ComputedFields: never
        Insert: {
          acs?: number | null
          adr?: number | null
          captured_on: string
          created_at?: string
          headshot_pct?: number | null
          id?: string
          kd?: number | null
          matches_played?: number | null
          notes?: string | null
          rank?: string | null
          source?: string
          updated_at?: string
          user_id: string
          win_rate?: number | null
        }
        Update: {
          acs?: number | null
          adr?: number | null
          captured_on?: string
          created_at?: string
          headshot_pct?: number | null
          id?: string
          kd?: number | null
          matches_played?: number | null
          notes?: string | null
          rank?: string | null
          source?: string
          updated_at?: string
          user_id?: string
          win_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "performance_snapshots_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      player_accounts: {
        Row: {
          created_at: string
          current_rank: string | null
          experience: string
          id: string
          improvement_goal: string
          main_agent: string
          preferred_agents: string[]
          preferred_role: string
          rank_source: string
          region: string
          riot_name: string
          riot_tag: string
          riot_verified: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_rank?: string | null
          experience: string
          id?: string
          improvement_goal: string
          main_agent: string
          preferred_agents?: string[]
          preferred_role: string
          rank_source?: string
          region: string
          riot_name: string
          riot_tag: string
          riot_verified?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_rank?: string | null
          experience?: string
          id?: string
          improvement_goal?: string
          main_agent?: string
          preferred_agents?: string[]
          preferred_role?: string
          rank_source?: string
          region?: string
          riot_name?: string
          riot_tag?: string
          riot_verified?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          locale: string
          onboarding_completed: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          locale?: string
          onboarding_completed?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          locale?: string
          onboarding_completed?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      session_exercise_progress: {
        Row: {
          category: string
          completed: boolean
          completed_at: string | null
          created_at: string
          duration_minutes: number
          id: string
          instructions: string | null
          name: string
          position: number
          session_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          duration_minutes: number
          id?: string
          instructions?: string | null
          name: string
          position?: number
          session_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          duration_minutes?: number
          id?: string
          instructions?: string | null
          name?: string
          position?: number
          session_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_exercise_progress_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "training_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_exercise_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      training_exercises: {
        Row: {
          category: string
          created_at: string
          duration_minutes: number
          id: string
          instructions: string | null
          name: string
          plan_id: string
          position: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          duration_minutes: number
          id?: string
          instructions?: string | null
          name: string
          plan_id: string
          position?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          duration_minutes?: number
          id?: string
          instructions?: string | null
          name?: string
          plan_id?: string
          position?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_exercises_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "training_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_exercises_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      training_plans: {
        Row: {
          archived: boolean
          created_at: string
          difficulty: string
          id: string
          objective: string
          source: string
          title: string
          updated_at: string
          user_id: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          difficulty?: string
          id?: string
          objective: string
          source?: string
          title: string
          updated_at?: string
          user_id: string
          weekdays?: number[]
        }
        Update: {
          archived?: boolean
          created_at?: string
          difficulty?: string
          id?: string
          objective?: string
          source?: string
          title?: string
          updated_at?: string
          user_id?: string
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "training_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      training_sessions: {
        Row: {
          created_at: string
          elapsed_seconds: number
          finished_at: string | null
          id: string
          last_resumed_at: string | null
          notes: string | null
          plan_id: string | null
          plan_title: string
          rating: number | null
          started_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          elapsed_seconds?: number
          finished_at?: string | null
          id?: string
          last_resumed_at?: string | null
          notes?: string | null
          plan_id?: string | null
          plan_title: string
          rating?: number | null
          started_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          elapsed_seconds?: number
          finished_at?: string | null
          id?: string
          last_resumed_at?: string | null
          notes?: string | null
          plan_id?: string | null
          plan_title?: string
          rating?: number | null
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_sessions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "training_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vod_reviews: {
        Row: {
          analysis_status: string
          created_at: string
          file_name: string
          file_size: number
          id: string
          match_id: string | null
          mime_type: string
          notes: string | null
          review_status: string
          storage_path: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_status?: string
          created_at?: string
          file_name: string
          file_size: number
          id?: string
          match_id?: string | null
          mime_type: string
          notes?: string | null
          review_status?: string
          storage_path: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          analysis_status?: string
          created_at?: string
          file_name?: string
          file_size?: number
          id?: string
          match_id?: string | null
          mime_type?: string
          notes?: string | null
          review_status?: string
          storage_path?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vod_reviews_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vod_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vod_timestamps: {
        Row: {
          category: string
          created_at: string
          id: string
          note: string
          time_seconds: number
          updated_at: string
          user_id: string
          vod_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          id?: string
          note: string
          time_seconds: number
          updated_at?: string
          user_id: string
          vod_id: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          note?: string
          time_seconds?: number
          updated_at?: string
          user_id?: string
          vod_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vod_timestamps_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vod_timestamps_vod_id_fkey"
            columns: ["vod_id"]
            isOneToOne: false
            referencedRelation: "vod_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      agent_statistics: {
        Row: {
          agent: string | null
          avg_acs: number | null
          avg_adr: number | null
          avg_headshot_pct: number | null
          avg_kd: number | null
          last_played_at: string | null
          losses: number | null
          matches: number | null
          user_id: string | null
          win_rate: number | null
          wins: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "matches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      map_statistics: {
        Row: {
          avg_acs: number | null
          avg_adr: number | null
          avg_headshot_pct: number | null
          avg_kd: number | null
          last_played_at: string | null
          losses: number | null
          map: string | null
          matches: number | null
          user_id: string | null
          win_rate: number | null
          wins: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "matches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
