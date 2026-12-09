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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      access_invites: {
        Row: {
          accepted_at: string | null
          clearance: number
          created_at: string
          department_id: string | null
          email: string
          id: string
          invited_by: string | null
          nome: string | null
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          clearance?: number
          created_at?: string
          department_id?: string | null
          email: string
          id?: string
          invited_by?: string | null
          nome?: string | null
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          accepted_at?: string | null
          clearance?: number
          created_at?: string
          department_id?: string | null
          email?: string
          id?: string
          invited_by?: string | null
          nome?: string | null
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "access_invites_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_processing_log: {
        Row: {
          actor_id: string | null
          chars_sent: number
          classification: number
          cost_usd: number | null
          created_at: string
          detail: string | null
          fields: NonNullable<Json>
          id: string
          model: string | null
          product_id: string | null
          provider: string
          purpose: string
          related_product_id: string | null
          removed_items: number
          status: string
          tokens_in: number | null
          tokens_out: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          chars_sent?: number
          classification: number
          cost_usd?: number | null
          created_at?: string
          detail?: string | null
          fields?: NonNullable<Json>
          id?: string
          model?: string | null
          product_id?: string | null
          provider: string
          purpose: string
          related_product_id?: string | null
          removed_items?: number
          status: string
          tokens_in?: number | null
          tokens_out?: number | null
          updated_at?: string
        }
        Update: {
          actor_id?: string | null
          chars_sent?: number
          classification?: number
          cost_usd?: number | null
          created_at?: string
          detail?: string | null
          fields?: NonNullable<Json>
          id?: string
          model?: string | null
          product_id?: string | null
          provider?: string
          purpose?: string
          related_product_id?: string | null
          removed_items?: number
          status?: string
          tokens_in?: number | null
          tokens_out?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_processing_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_processing_log_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_processing_log_related_product_id_fkey"
            columns: ["related_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          id: number
          new_data: Json | null
          occurred_at: string
          old_data: Json | null
          product_id: string | null
          row_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          id?: never
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          product_id?: string | null
          row_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          id?: never
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          product_id?: string | null
          row_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      business_units: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      departments: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      hub_shared: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          key: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: NonNullable<Json>
          key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      intelligence_queue: {
        Row: {
          attempts: number
          created_at: string
          last_error: string | null
          product_id: string
          queued_at: string
          reason: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          last_error?: string | null
          product_id: string
          queued_at?: string
          reason: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          last_error?: string | null
          product_id?: string
          queued_at?: string
          reason?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intelligence_queue_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      intelligence_recommendations: {
        Row: {
          confidence: number
          coverage: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          decision_reason: string | null
          dedupe_key: string
          engine_version: string
          fingerprint: string
          history: NonNullable<Json>
          id: string
          kind: string
          payload: NonNullable<Json>
          product_id: string
          related_product_id: string | null
          rules_version: number
          run_id: string | null
          score: number | null
          source: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confidence: number
          coverage: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          decision_reason?: string | null
          dedupe_key: string
          engine_version: string
          fingerprint: string
          history?: NonNullable<Json>
          id?: string
          kind: string
          payload?: NonNullable<Json>
          product_id: string
          related_product_id?: string | null
          rules_version?: number
          run_id?: string | null
          score?: number | null
          source?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          confidence?: number
          coverage?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          decision_reason?: string | null
          dedupe_key?: string
          engine_version?: string
          fingerprint?: string
          history?: NonNullable<Json>
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          product_id?: string
          related_product_id?: string | null
          rules_version?: number
          run_id?: string | null
          score?: number | null
          source?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intelligence_recommendations_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intelligence_recommendations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intelligence_recommendations_related_product_id_fkey"
            columns: ["related_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intelligence_recommendations_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "intelligence_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      intelligence_runs: {
        Row: {
          created_at: string
          engine_version: string
          error: string | null
          finished_at: string | null
          id: string
          product_id: string | null
          rules_version: number
          scope: string
          started_by: string
          status: string
          summary: NonNullable<Json>
          trigger_kind: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          engine_version: string
          error?: string | null
          finished_at?: string | null
          id?: string
          product_id?: string | null
          rules_version?: number
          scope: string
          started_by?: string
          status?: string
          summary?: NonNullable<Json>
          trigger_kind?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          engine_version?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          product_id?: string | null
          rules_version?: number
          scope?: string
          started_by?: string
          status?: string
          summary?: NonNullable<Json>
          trigger_kind?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intelligence_runs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intelligence_runs_started_by_fkey"
            columns: ["started_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_data: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          product_id: string
          slice: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: NonNullable<Json>
          product_id: string
          slice: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          product_id?: string
          slice?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_data_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_members: {
        Row: {
          added_by: string | null
          created_at: string
          id: string
          member_role: string
          product_id: string
          updated_at: string
          user_id: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          id?: string
          member_role?: string
          product_id: string
          updated_at?: string
          user_id: string
          valid_until?: string | null
        }
        Update: {
          added_by?: string | null
          created_at?: string
          id?: string
          member_role?: string
          product_id?: string
          updated_at?: string
          user_id?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_members_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          business_unit_id: string | null
          category: string
          classification: number
          created_at: string
          created_by: string | null
          deleted_at: string | null
          health: string
          id: string
          is_demo: boolean
          launch_date: string | null
          lifecycle_stage: string
          name: string
          owner_display: string | null
          owner_id: string | null
          priority: string
          short_name: string | null
          sponsor_display: string | null
          sponsor_id: string | null
          summary: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_unit_id?: string | null
          category: string
          classification?: number
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          health?: string
          id?: string
          is_demo?: boolean
          launch_date?: string | null
          lifecycle_stage?: string
          name: string
          owner_display?: string | null
          owner_id?: string | null
          priority?: string
          short_name?: string | null
          sponsor_display?: string | null
          sponsor_id?: string | null
          summary?: string
          updated_at?: string
        }
        Update: {
          business_unit_id?: string | null
          category?: string
          classification?: number
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          health?: string
          id?: string
          is_demo?: boolean
          launch_date?: string | null
          lifecycle_stage?: string
          name?: string
          owner_display?: string | null
          owner_id?: string | null
          priority?: string
          short_name?: string | null
          sponsor_display?: string | null
          sponsor_id?: string | null
          summary?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_business_unit_id_fkey"
            columns: ["business_unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_sponsor_id_fkey"
            columns: ["sponsor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          department_id: string | null
          email: string
          id: string
          nome: string
          preferences: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          department_id?: string | null
          email: string
          id: string
          nome?: string
          preferences?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          department_id?: string | null
          email?: string
          id?: string
          nome?: string
          preferences?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_clearances: {
        Row: {
          created_at: string
          level: number
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          level?: number
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          level?: number
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_clearances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          granted_by: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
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
      can_access: {
        Args: { _classification: number; _product_id: string }
        Returns: boolean
      }
      can_access_product: { Args: { _product_id: string }; Returns: boolean }
      can_edit: {
        Args: { _classification: number; _product_id: string }
        Returns: boolean
      }
      can_edit_product: { Args: { _product_id: string }; Returns: boolean }
      can_manage_members: { Args: { _product_id: string }; Returns: boolean }
      current_clearance: { Args: Record<PropertyKey, never>; Returns: number }
      enqueue_intelligence: {
        Args: { _product_id: string; _reason: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_product_member: { Args: { _product_id: string }; Returns: boolean }
      load_demo_workspace: { Args: { _payload: Json }; Returns: number }
      people_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          department_id: string
          id: string
          nome: string
        }[]
      }
      try_uuid: { Args: { _value: string }; Returns: string }
    }
    Enums: {
      app_role:
        | "superadmin"
        | "diretoria"
        | "gestao_produto"
        | "gestor_departamento"
        | "colaborador"
        | "observador"
        | "convidado_externo"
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
      app_role: [
        "superadmin",
        "diretoria",
        "gestao_produto",
        "gestor_departamento",
        "colaborador",
        "observador",
        "convidado_externo",
      ],
    },
  },
} as const
