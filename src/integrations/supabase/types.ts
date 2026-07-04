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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      exercises: {
        Row: {
          created_at: string
          grip: string | null
          id: string
          name: string
          reps: number
          sets: number
          weight_kg: number
          workout_id: string
        }
        Insert: {
          created_at?: string
          grip?: string | null
          id?: string
          name: string
          reps?: number
          sets?: number
          weight_kg?: number
          workout_id: string
        }
        Update: {
          created_at?: string
          grip?: string | null
          id?: string
          name?: string
          reps?: number
          sets?: number
          weight_kg?: number
          workout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercises_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      exercises_library: {
        Row: {
          category: string
          equipment: string
          id: number
          name: string
        }
        Insert: {
          category: string
          equipment: string
          id?: number
          name: string
        }
        Update: {
          category?: string
          equipment?: string
          id?: number
          name?: string
        }
        Relationships: []
      }
      goals: {
        Row: {
          created_at: string
          current_value: number | null
          deadline: string | null
          description: string | null
          id: string
          metric: Database["public"]["Enums"]["goal_metric"] | null
          name: string
          status: Database["public"]["Enums"]["goal_status"]
          target_value: number | null
          type: Database["public"]["Enums"]["goal_type"]
          unit: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_value?: number | null
          deadline?: string | null
          description?: string | null
          id?: string
          metric?: Database["public"]["Enums"]["goal_metric"] | null
          name: string
          status?: Database["public"]["Enums"]["goal_status"]
          target_value?: number | null
          type: Database["public"]["Enums"]["goal_type"]
          unit?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_value?: number | null
          deadline?: string | null
          description?: string | null
          id?: string
          metric?: Database["public"]["Enums"]["goal_metric"] | null
          name?: string
          status?: Database["public"]["Enums"]["goal_status"]
          target_value?: number | null
          type?: Database["public"]["Enums"]["goal_type"]
          unit?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      milestones: {
        Row: {
          completed: boolean
          completed_at: string | null
          created_at: string
          goal_id: string
          id: string
          title: string
          week_number: number
        }
        Insert: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          goal_id: string
          id?: string
          title: string
          week_number: number
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          goal_id?: string
          id?: string
          title?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "milestones_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_records: {
        Row: {
          achieved_at: string
          category: string
          created_at: string
          event_name: string
          id: string
          pr_type: string
          session_id: string | null
          user_id: string
          value: number
          workout_id: string | null
        }
        Insert: {
          achieved_at?: string
          category: string
          created_at?: string
          event_name: string
          id?: string
          pr_type: string
          session_id?: string | null
          user_id: string
          value: number
          workout_id?: string | null
        }
        Update: {
          achieved_at?: string
          category?: string
          created_at?: string
          event_name?: string
          id?: string
          pr_type?: string
          session_id?: string | null
          user_id?: string
          value?: number
          workout_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "personal_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "triathlon_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_records_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          strava_access_token: string | null
          strava_athlete_id: number | null
          strava_client_id: string | null
          strava_client_secret: string | null
          strava_last_synced: string | null
          strava_refresh_token: string | null
          strava_token_expires_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id?: string
          strava_access_token?: string | null
          strava_athlete_id?: number | null
          strava_client_id?: string | null
          strava_client_secret?: string | null
          strava_last_synced?: string | null
          strava_refresh_token?: string | null
          strava_token_expires_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          strava_access_token?: string | null
          strava_athlete_id?: number | null
          strava_client_id?: string | null
          strava_client_secret?: string | null
          strava_last_synced?: string | null
          strava_refresh_token?: string | null
          strava_token_expires_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      race_times: {
        Row: {
          bike_seconds: number
          created_at: string
          goal_id: string
          id: string
          run_seconds: number
          swim_seconds: number
          t1_seconds: number
          t2_seconds: number
          time_type: string
        }
        Insert: {
          bike_seconds?: number
          created_at?: string
          goal_id: string
          id?: string
          run_seconds?: number
          swim_seconds?: number
          t1_seconds?: number
          t2_seconds?: number
          time_type: string
        }
        Update: {
          bike_seconds?: number
          created_at?: string
          goal_id?: string
          id?: string
          run_seconds?: number
          swim_seconds?: number
          t1_seconds?: number
          t2_seconds?: number
          time_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "race_times_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      template_exercises: {
        Row: {
          default_reps: number
          default_sets: number
          default_weight_kg: number
          id: string
          name: string
          sort_order: number
          template_id: string
        }
        Insert: {
          default_reps?: number
          default_sets?: number
          default_weight_kg?: number
          id?: string
          name: string
          sort_order?: number
          template_id: string
        }
        Update: {
          default_reps?: number
          default_sets?: number
          default_weight_kg?: number
          id?: string
          name?: string
          sort_order?: number
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "template_exercises_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workout_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      training_plan_phase_volumes: {
        Row: {
          created_at: string
          discipline: string
          distance_km: number
          duration_minutes: number
          goal_id: string
          id: string
          phase: string
          week_number: number | null
          workout_type: string
        }
        Insert: {
          created_at?: string
          discipline: string
          distance_km?: number
          duration_minutes?: number
          goal_id: string
          id?: string
          phase: string
          week_number?: number | null
          workout_type: string
        }
        Update: {
          created_at?: string
          discipline?: string
          distance_km?: number
          duration_minutes?: number
          goal_id?: string
          id?: string
          phase?: string
          week_number?: number | null
          workout_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_plan_phase_volumes_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      training_plan_schedule: {
        Row: {
          created_at: string
          day_of_week: number
          discipline: string
          goal_id: string
          id: string
          is_optional: boolean
          week_number: number | null
          workout_type: string
        }
        Insert: {
          created_at?: string
          day_of_week: number
          discipline: string
          goal_id: string
          id?: string
          is_optional?: boolean
          week_number?: number | null
          workout_type: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          discipline?: string
          goal_id?: string
          id?: string
          is_optional?: boolean
          week_number?: number | null
          workout_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_plan_schedule_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      training_plan_weeks: {
        Row: {
          bike_km: number
          created_at: string
          goal_id: string
          id: string
          label: string | null
          notes: string | null
          run_km: number
          swim_km: number
          week_number: number
        }
        Insert: {
          bike_km?: number
          created_at?: string
          goal_id: string
          id?: string
          label?: string | null
          notes?: string | null
          run_km?: number
          swim_km?: number
          week_number: number
        }
        Update: {
          bike_km?: number
          created_at?: string
          goal_id?: string
          id?: string
          label?: string | null
          notes?: string | null
          run_km?: number
          swim_km?: number
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "training_plan_weeks_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      triathlon_sessions: {
        Row: {
          created_at: string
          date: string
          discipline: Database["public"]["Enums"]["triathlon_discipline"]
          distance_km: number
          duration_minutes: number
          elevation_gain_m: number | null
          id: string
          notes: string | null
          strava_activity_id: number | null
          user_id: string
          workout_type: string | null
        }
        Insert: {
          created_at?: string
          date?: string
          discipline: Database["public"]["Enums"]["triathlon_discipline"]
          distance_km?: number
          duration_minutes?: number
          elevation_gain_m?: number | null
          id?: string
          notes?: string | null
          strava_activity_id?: number | null
          user_id: string
          workout_type?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          discipline?: Database["public"]["Enums"]["triathlon_discipline"]
          distance_km?: number
          duration_minutes?: number
          elevation_gain_m?: number | null
          id?: string
          notes?: string | null
          strava_activity_id?: number | null
          user_id?: string
          workout_type?: string | null
        }
        Relationships: []
      }
      workout_templates: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
          workout_type: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id: string
          workout_type?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
          workout_type?: string | null
        }
        Relationships: []
      }
      workouts: {
        Row: {
          created_at: string
          date: string
          id: string
          name: string
          notes: string | null
          user_id: string
          workout_type: string | null
        }
        Insert: {
          created_at?: string
          date?: string
          id?: string
          name: string
          notes?: string | null
          user_id: string
          workout_type?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          name?: string
          notes?: string | null
          user_id?: string
          workout_type?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      goal_metric:
        | "run_km_week"
        | "bike_km_week"
        | "swim_km_week"
        | "run_km_total"
        | "bike_km_total"
        | "swim_km_total"
        | "bench_press_kg"
        | "squat_kg"
        | "deadlift_kg"
        | "workout_count_week"
        | "custom"
      goal_status: "active" | "completed" | "archived"
      goal_type: "target" | "training_plan" | "race"
      triathlon_discipline: "swim" | "bike" | "run"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      goal_metric: [
        "run_km_week",
        "bike_km_week",
        "swim_km_week",
        "run_km_total",
        "bike_km_total",
        "swim_km_total",
        "bench_press_kg",
        "squat_kg",
        "deadlift_kg",
        "workout_count_week",
        "custom",
      ],
      goal_status: ["active", "completed", "archived"],
      goal_type: ["target", "training_plan", "race"],
      triathlon_discipline: ["swim", "bike", "run"],
    },
  },
} as const
