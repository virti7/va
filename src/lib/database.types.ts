export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          avatar_url: string | null;
          role: string | null;
          organization_id: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: string | null;
          organization_id?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: string | null;
          organization_id?: string | null;
          updated_at?: string | null;
        };
      };
      organizations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          created_at: string | null;
          updated_at: string | null;
          created_by: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          created_by?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          updated_at?: string | null;
        };
      };
      organization_members: {
        Row: {
          id: string;
          organization_id: string;
          user_id: string;
          role: string;
          invited_by: string | null;
          joined_at: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          organization_id: string;
          user_id: string;
          role?: string;
          invited_by?: string | null;
          joined_at?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          organization_id?: string;
          user_id?: string;
          role?: string;
          updated_at?: string | null;
        };
      };
      invitations: {
        Row: {
          id: string;
          organization_id: string;
          email: string;
          token: string;
          role: string;
          invited_by: string;
          accepted_at: string | null;
          expires_at: string;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          organization_id: string;
          email: string;
          token?: string;
          role?: string;
          invited_by: string;
          accepted_at?: string | null;
          expires_at: string;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          organization_id?: string;
          email?: string;
          token?: string;
          role?: string;
          invited_by?: string;
          accepted_at?: string | null;
          expires_at?: string;
          created_at?: string | null;
        };
      };
      workspaces: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          slug: string;
          created_at: string | null;
          updated_at: string | null;
          created_by: string | null;
        };
        Insert: {
          id?: string;
          organization_id: string;
          name: string;
          slug: string;
          created_by?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          organization_id?: string;
          name?: string;
          slug?: string;
          updated_at?: string | null;
        };
      };
      clients: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          email: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          organization_id: string;
          name: string;
          email?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          name?: string;
          email?: string | null;
          updated_at?: string | null;
        };
      };
      projects: {
        Row: {
          id: string;
          workspace_id: string;
          organization_id: string;
          client_id: string | null;
          name: string;
          description: string;
          status: string;
          start_date: string | null;
          deadline: string | null;
          planned_go_live: string | null;
          actual_go_live: string | null;
          current_phase: string | null;
          created_by: string;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          organization_id: string;
          client_id?: string | null;
          name: string;
          description?: string;
          status?: string;
          start_date?: string | null;
          deadline?: string | null;
          planned_go_live?: string | null;
          actual_go_live?: string | null;
          current_phase?: string | null;
          created_by: string;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          client_id?: string | null;
          name?: string;
          description?: string;
          status?: string;
          start_date?: string | null;
          deadline?: string | null;
          planned_go_live?: string | null;
          actual_go_live?: string | null;
          current_phase?: string | null;
          updated_at?: string | null;
        };
      };
      project_members: {
        Row: {
          id: string;
          project_id: string;
          user_id: string;
          role: string;
          joined_at: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          user_id: string;
          role?: string;
          joined_at?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          user_id?: string;
          role?: string;
          updated_at?: string | null;
        };
      };
      project_phases: {
        Row: {
          id: string;
          project_id: string;
          phase_key: string;
          label: string;
          state: string;
          verified_by: string | null;
          verified_at: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          phase_key: string;
          label: string;
          state?: string;
          verified_by?: string | null;
          verified_at?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          phase_key?: string;
          label?: string;
          state?: string;
          verified_by?: string | null;
          verified_at?: string | null;
          updated_at?: string | null;
        };
      };
      tasks: {
        Row: {
          id: string;
          phase_id: string;
          project_id: string;
          task_id: string;
          title: string;
          description: string | null;
          assignee_id: string | null;
          status: string;
          priority: string | null;
          deadline: string | null;
          sort_position: number;
          created_by: string;
          completed_at: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          phase_id: string;
          project_id: string;
          task_id: string;
          title: string;
          description?: string | null;
          assignee_id?: string | null;
          status?: string;
          priority?: string | null;
          deadline?: string | null;
          sort_position?: number;
          created_by: string;
          completed_at?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          phase_id?: string;
          project_id?: string;
          task_id?: string;
          title?: string;
          description?: string | null;
          assignee_id?: string | null;
          status?: string;
          priority?: string | null;
          deadline?: string | null;
          sort_position?: number;
          completed_at?: string | null;
          updated_at?: string | null;
        };
      };
      subtasks: {
        Row: {
          id: string;
          task_id: string;
          text: string;
          checked: boolean;
          sort_position: number;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          task_id: string;
          text: string;
          checked?: boolean;
          sort_position?: number;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          task_id?: string;
          text?: string;
          checked?: boolean;
          sort_position?: number;
          updated_at?: string | null;
        };
      };
      documents: {
        Row: {
          id: string;
          project_id: string;
          title: string;
          content: any;
          version: number;
          updated_by: string | null;
          updated_at: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          title: string;
          content?: any;
          version?: number;
          updated_by?: string | null;
          updated_at?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          title?: string;
          content?: any;
          version?: number;
          updated_by?: string | null;
          updated_at?: string | null;
        };
      };
      document_versions: {
        Row: {
          id: string;
          document_id: string;
          content: any;
          version: number;
          updated_by: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          document_id: string;
          content?: any;
          version?: number;
          updated_by?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          document_id?: string;
          content?: any;
          version?: number;
          updated_by?: string | null;
          created_at?: string | null;
        };
      };
      updates: {
        Row: {
          id: string;
          phase_id: string;
          project_id: string;
          text: string;
          kind: string;
          author_id: string;
          author_name: string;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          phase_id: string;
          project_id: string;
          text: string;
          kind?: string;
          author_id: string;
          author_name?: string;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          phase_id?: string;
          project_id?: string;
          text?: string;
          kind?: string;
          author_id?: string;
          author_name?: string;
          created_at?: string | null;
        };
      };
      comments: {
        Row: {
          id: string;
          task_id: string | null;
          document_id: string | null;
          phase_id: string | null;
          author_id: string;
          author_name: string;
          text: string;
          parent_id: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          task_id?: string | null;
          document_id?: string | null;
          phase_id?: string | null;
          author_id: string;
          author_name?: string;
          text: string;
          parent_id?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          task_id?: string | null;
          document_id?: string | null;
          phase_id?: string | null;
          author_id?: string;
          author_name?: string;
          text?: string;
          parent_id?: string | null;
          updated_at?: string | null;
        };
      };
      attachments: {
        Row: {
          id: string;
          task_id: string | null;
          phase_id: string | null;
          document_id: string | null;
          name: string;
          url: string;
          kind: string;
          size: number | null;
          mime_type: string | null;
          uploaded_by: string;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          task_id?: string | null;
          phase_id?: string | null;
          document_id?: string | null;
          name: string;
          url: string;
          kind: string;
          size?: number | null;
          mime_type?: string | null;
          uploaded_by: string;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          task_id?: string | null;
          phase_id?: string | null;
          document_id?: string | null;
          name?: string;
          url?: string;
          kind?: string;
          size?: number | null;
          mime_type?: string | null;
          created_at?: string | null;
        };
      };
      feedback: {
        Row: {
          id: string;
          phase_id: string;
          project_id: string;
          author_id: string;
          author_name: string;
          text: string;
          status: string;
          created_at: string | null;
          resolved_at: string | null;
        };
        Insert: {
          id?: string;
          phase_id: string;
          project_id: string;
          author_id: string;
          author_name?: string;
          text: string;
          status?: string;
          created_at?: string | null;
          resolved_at?: string | null;
        };
        Update: {
          id?: string;
          phase_id?: string;
          project_id?: string;
          author_id?: string;
          author_name?: string;
          text?: string;
          status?: string;
          resolved_at?: string | null;
          updated_at?: string | null;
        };
      };
      payments: {
        Row: {
          id: string;
          project_id: string;
          label: string;
          amount: number;
          date: string | null;
          received: boolean;
          received_at: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          label: string;
          amount: number;
          date?: string | null;
          received?: boolean;
          received_at?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          label?: string;
          amount?: number;
          date?: string | null;
          received?: boolean;
          received_at?: string | null;
          updated_at?: string | null;
        };
      };
      expenses: {
        Row: {
          id: string;
          project_id: string;
          label: string;
          amount: number;
          category: string;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          label: string;
          amount: number;
          category: string;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          label?: string;
          amount?: number;
          category?: string;
          updated_at?: string | null;
        };
      };
      investments: {
        Row: {
          id: string;
          project_id: string;
          partner: string;
          amount: number;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          partner: string;
          amount: number;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          partner?: string;
          amount?: number;
          updated_at?: string | null;
        };
      };
      infrastructure: {
        Row: {
          id: string;
          project_id: string;
          hosting_provider: string | null;
          domain: string | null;
          repo_url: string | null;
          staging_url: string | null;
          production_url: string | null;
          renewal_date: string | null;
          deploy_status: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          hosting_provider?: string | null;
          domain?: string | null;
          repo_url?: string | null;
          staging_url?: string | null;
          production_url?: string | null;
          renewal_date?: string | null;
          deploy_status?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          hosting_provider?: string | null;
          domain?: string | null;
          repo_url?: string | null;
          staging_url?: string | null;
          production_url?: string | null;
          renewal_date?: string | null;
          deploy_status?: string | null;
          updated_at?: string | null;
        };
      };
      work_status: {
        Row: {
          id: string;
          user_id: string;
          organization_id: string;
          project_id: string | null;
          task_id: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          organization_id: string;
          project_id?: string | null;
          task_id?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          organization_id?: string;
          project_id?: string | null;
          task_id?: string | null;
          updated_at?: string | null;
        };
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          organization_id: string;
          type: string;
          title: string;
          message: string;
          read: boolean;
          link: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          organization_id: string;
          type: string;
          title: string;
          message: string;
          read?: boolean;
          link?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          organization_id?: string;
          type?: string;
          title?: string;
          message?: string;
          read?: boolean;
          link?: string | null;
          updated_at?: string | null;
        };
      };
      activity_logs: {
        Row: {
          id: string;
          organization_id: string;
          user_id: string;
          action: string;
          target_type: string | null;
          target_id: string | null;
          metadata: any | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          organization_id: string;
          user_id: string;
          action: string;
          target_type?: string | null;
          target_id?: string | null;
          metadata?: any | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          organization_id?: string;
          user_id?: string;
          action?: string;
          target_type?: string | null;
          target_id?: string | null;
          metadata?: any | null;
          created_at?: string | null;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      seed_organization: {
        Args: {
          owner_email: string;
          organization_name: string;
        };
        Returns: {
          organization_id: string;
        };
      };
      invite_partner: {
        Args: {
          organization_id: string;
          email: string;
          role: string;
          invited_by: string;
        };
        Returns: {
          invitation_id: string;
        };
      };
      revoke_invitation: {
        Args: {
          invitation_id: string;
          organization_id: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
