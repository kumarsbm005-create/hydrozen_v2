/**
 * @file types/database.types.ts
 * @description Hand-authored types matching the Supabase schema defined in
 * Phase 2.0 (Database Schema), Phase 2.1 (Marketplace Tables), and Phase 2.2
 * (RLS, Policies, Search Infrastructure).
 *
 * NOTE: If you have run `supabase gen types typescript --linked` against
 * the live project, that generated file is the source of truth and should
 * replace this one verbatim — this hand-authored version exists so the
 * repository layer has a typed `Database` to compile against right now.
 * Regenerating later is a drop-in replacement as long as table/column
 * names below match your actual migrations.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
          bio: string | null;
          website_url: string | null;
          role: Database["public"]["Enums"]["user_role"];
          is_banned: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username: string;
          display_name?: string | null;
          avatar_url?: string | null;
          bio?: string | null;
          website_url?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          is_banned?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string;
          display_name?: string | null;
          avatar_url?: string | null;
          bio?: string | null;
          website_url?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          is_banned?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };

      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          icon: string | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          icon?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          icon?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };

      models: {
        Row: {
          id: string;
          slug: string;
          name: string;
          category: Database["public"]["Enums"]["model_category"];
          provider: string;
          icon: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          category: Database["public"]["Enums"]["model_category"];
          provider: string;
          icon?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          category?: Database["public"]["Enums"]["model_category"];
          provider?: string;
          icon?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };

      prompts: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          slug: string;
          description: string | null;
          content: string;
          category_id: string | null;
          model_id: string | null;
          cover_image_url: string | null;
          tags: string[];
          status: Database["public"]["Enums"]["prompt_status"];
          is_featured: boolean;
          views_count: number;
          downloads_count: number;
          copies_count: number;
          generates_count: number;
          created_at: string;
          updated_at: string;
          published_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          slug: string;
          description?: string | null;
          content: string;
          category_id?: string | null;
          model_id?: string | null;
          cover_image_url?: string | null;
          tags?: string[];
          status?: Database["public"]["Enums"]["prompt_status"];
          is_featured?: boolean;
          views_count?: number;
          downloads_count?: number;
          copies_count?: number;
          generates_count?: number;
          created_at?: string;
          updated_at?: string;
          published_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          slug?: string;
          description?: string | null;
          content?: string;
          category_id?: string | null;
          model_id?: string | null;
          cover_image_url?: string | null;
          tags?: string[];
          status?: Database["public"]["Enums"]["prompt_status"];
          is_featured?: boolean;
          views_count?: number;
          downloads_count?: number;
          copies_count?: number;
          generates_count?: number;
          created_at?: string;
          updated_at?: string;
          published_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "prompts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "prompts_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "prompts_model_id_fkey";
            columns: ["model_id"];
            isOneToOne: false;
            referencedRelation: "models";
            referencedColumns: ["id"];
          },
        ];
      };

      bookmarks: {
        Row: {
          id: string;
          user_id: string;
          prompt_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          prompt_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          prompt_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bookmarks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookmarks_prompt_id_fkey";
            columns: ["prompt_id"];
            isOneToOne: false;
            referencedRelation: "prompts";
            referencedColumns: ["id"];
          },
        ];
      };

      collections: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          slug: string;
          description: string | null;
          cover_image_url: string | null;
          is_public: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          slug: string;
          description?: string | null;
          cover_image_url?: string | null;
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          cover_image_url?: string | null;
          is_public?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collections_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };

      collection_prompts: {
        Row: {
          id: string;
          collection_id: string;
          prompt_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          collection_id: string;
          prompt_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          collection_id?: string;
          prompt_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collection_prompts_collection_id_fkey";
            columns: ["collection_id"];
            isOneToOne: false;
            referencedRelation: "collections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collection_prompts_prompt_id_fkey";
            columns: ["prompt_id"];
            isOneToOne: false;
            referencedRelation: "prompts";
            referencedColumns: ["id"];
          },
        ];
      };

      comments: {
        Row: {
          id: string;
          prompt_id: string;
          user_id: string;
          content: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          prompt_id: string;
          user_id: string;
          content: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          prompt_id?: string;
          user_id?: string;
          content?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "comments_prompt_id_fkey";
            columns: ["prompt_id"];
            isOneToOne: false;
            referencedRelation: "prompts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };

      analytics_events: {
        Row: {
          id: string;
          prompt_id: string;
          user_id: string | null;
          event_type: Database["public"]["Enums"]["analytics_event_type"];
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          prompt_id: string;
          user_id?: string | null;
          event_type: Database["public"]["Enums"]["analytics_event_type"];
          metadata?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          prompt_id?: string;
          user_id?: string | null;
          event_type?: Database["public"]["Enums"]["analytics_event_type"];
          metadata?: Json | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "analytics_events_prompt_id_fkey";
            columns: ["prompt_id"];
            isOneToOne: false;
            referencedRelation: "prompts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "analytics_events_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };

      reports: {
        Row: {
          id: string;
          prompt_id: string;
          reporter_id: string;
          reason: string;
          status: Database["public"]["Enums"]["report_status"];
          created_at: string;
          resolved_at: string | null;
        };
        Insert: {
          id?: string;
          prompt_id: string;
          reporter_id: string;
          reason: string;
          status?: Database["public"]["Enums"]["report_status"];
          created_at?: string;
          resolved_at?: string | null;
        };
        Update: {
          id?: string;
          prompt_id?: string;
          reporter_id?: string;
          reason?: string;
          status?: Database["public"]["Enums"]["report_status"];
          created_at?: string;
          resolved_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "reports_prompt_id_fkey";
            columns: ["prompt_id"];
            isOneToOne: false;
            referencedRelation: "prompts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
    };

    Views: {
      [_ in never]: never;
    };

    Functions: {
      increment_prompt_views: {
        Args: { p_prompt_id: string };
        Returns: void;
      };
      increment_prompt_downloads: {
        Args: { p_prompt_id: string };
        Returns: void;
      };
      increment_prompt_copies: {
        Args: { p_prompt_id: string };
        Returns: void;
      };
      increment_prompt_generates: {
        Args: { p_prompt_id: string };
        Returns: void;
      };
      search_prompts: {
        Args: {
          p_query: string;
          p_model_id?: string | null;
          p_category_id?: string | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: Database["public"]["Tables"]["prompts"]["Row"][];
      };
    };

    Enums: {
      user_role: "guest" | "member" | "creator" | "moderator" | "admin";
      prompt_status: "draft" | "published" | "archived" | "removed";
      model_category: "image" | "video" | "audio" | "text" | "code" | "3d";
      analytics_event_type:
        | "view"
        | "copy"
        | "download"
        | "generate"
        | "share"
        | "bookmark";
      report_status: "pending" | "reviewing" | "resolved" | "dismissed";
    };

    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

/**
 * Convenience row/insert/update aliases so repositories don't need to
 * spell out `Database["public"]["Tables"]["prompts"]["Row"]` everywhere.
 */
export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];

export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];

export type Enums<T extends keyof Database["public"]["Enums"]> =
  Database["public"]["Enums"][T];

/** Row-level convenience aliases for the repository layer. */
export type UserRow = Tables<"users">;
export type CategoryRow = Tables<"categories">;
export type ModelRow = Tables<"models">;
export type PromptRow = Tables<"prompts">;
export type BookmarkRow = Tables<"bookmarks">;
export type CollectionRow = Tables<"collections">;
export type CollectionPromptRow = Tables<"collection_prompts">;
export type CommentRow = Tables<"comments">;
export type AnalyticsEventRow = Tables<"analytics_events">;
export type ReportRow = Tables<"reports">;
