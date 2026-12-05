import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getSupabase, type Database } from "./supabase";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type OrgMember = Database["public"]["Tables"]["organization_members"]["Row"];

interface AuthContextType {
  user: { id: string; email: string | null } | null;
  profile: Profile | null;
  organization: { id: string; name: string; slug: string } | null;
  memberRole: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<{ id: string; email: string | null } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [organization, setOrganization] = useState<{ id: string; name: string; slug: string } | null>(null);
  const [memberRole, setMemberRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const {
        data: { session },
      } = await getSupabase()!.auth.getSession();
      if (session?.user) {
        setUser({ id: session.user.id, email: session.user.email ?? null });
        await loadProfile(session.user.id);
      } else {
        setUser(null);
        setProfile(null);
        setOrganization(null);
        setMemberRole(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadProfile = useCallback(async (userId: string) => {
    const { data } = await getSupabase()!
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    const profileData = data as any;
    if (profileData) {
      setProfile(profileData);
      if (profileData.organization_id) {
        const { data: org } = await getSupabase()!
          .from("organizations")
          .select("id, name, slug")
          .eq("id", profileData.organization_id)
          .single();
        const orgData = org as any;
        if (orgData) setOrganization({ id: orgData.id, name: orgData.name, slug: orgData.slug });
        const { data: member } = await getSupabase()!
          .from("organization_members")
          .select("role")
          .eq("organization_id", profileData.organization_id)
          .eq("user_id", userId)
          .single();
        const memberData = member as any;
        if (memberData) setMemberRole(memberData.role);
      }
    }
  }, []);

  useEffect(() => {
    loadSession();

    const {
      data: { subscription },
    } = getSupabase()!.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        setUser({ id: session.user.id, email: session.user.email ?? null });
        loadProfile(session.user.id);
      } else if (event === "SIGNED_OUT") {
        setUser(null);
        setProfile(null);
        setOrganization(null);
        setMemberRole(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [loadSession, loadProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { error } = await getSupabase()!.auth.signInWithPassword({ email, password });
      if (!error) await loadSession();
      return { error: error?.message ?? null };
    },
    [loadSession],
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      const { error } = await getSupabase()!.auth.signUp({ email, password });
      return { error: error?.message ?? null };
    },
    [],
  );

  const signOut = useCallback(async () => {
    await getSupabase()!.auth.signOut();
    setUser(null);
    setProfile(null);
    setOrganization(null);
    setMemberRole(null);
  }, []);

  const resetPassword = useCallback(
    async (email: string) => {
      const { error } = await getSupabase()!.auth.resetPasswordForEmail(email, {
        redirectTo: `${import.meta.env.VITE_SITE_URL ?? window.location.origin}/reset-password`,
      });
      return { error: error?.message ?? null };
    },
    [],
  );

  const updatePassword = useCallback(
    async (newPassword: string) => {
      const { error } = await getSupabase()!.auth.updateUser({ password: newPassword });
      return { error: error?.message ?? null };
    },
    [],
  );

  const refreshProfile = useCallback(async () => {
    if (user) await loadProfile(user.id);
  }, [user, loadProfile]);

  if (!AuthContext) {
    // eslint-disable-next-line no-console
    console.error("AuthContext is not initialized");
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        organization,
        memberRole,
        isLoading,
        isAuthenticated: !!user,
        signIn,
        signUp,
        signOut,
        resetPassword,
        updatePassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}

export type { Profile, OrgMember };
