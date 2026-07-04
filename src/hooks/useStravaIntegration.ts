import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export function useStravaIntegration() {
  const { user, session } = useAuth();
  const queryClient = useQueryClient();
  const [isSyncing, setIsSyncing] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSavingCreds, setIsSavingCreds] = useState(false);

  const { data: stravaStatus, refetch: refetchStatus } = useQuery({
    queryKey: ["strava-status", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("strava_athlete_id, strava_last_synced, strava_client_id")
        .eq("user_id", user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const hasCredentials = !!stravaStatus?.strava_client_id;
  const isConnected = !!stravaStatus?.strava_athlete_id;
  const lastSynced = stravaStatus?.strava_last_synced ?? null;

  const saveCredentials = useCallback(
    async (clientId: string, clientSecret: string) => {
      if (!user) return;
      setIsSavingCreds(true);
      try {
        const { error } = await supabase
          .from("profiles")
          .update({
            strava_client_id: clientId,
            strava_client_secret: clientSecret,
          })
          .eq("user_id", user.id);
        if (error) throw error;
        toast.success("Strava credentials saved");
        await refetchStatus();
      } catch (err) {
        console.error("Failed to save Strava credentials:", err);
        toast.error("Failed to save credentials");
      } finally {
        setIsSavingCreds(false);
      }
    },
    [user]
  );

  const connectStrava = useCallback(async () => {
    try {
      const redirectUri = `${window.location.origin}/triathlon`;
      const { data, error } = await supabase.functions.invoke("strava-auth-url", {
        body: { redirect_uri: redirectUri },
      });
      if (error) throw error;
      window.location.href = data.url;
    } catch (err) {
      console.error("Failed to get Strava auth URL:", err);
      toast.error("Failed to initiate Strava connection");
    }
  }, []);

  const handleOAuthCallback = useCallback(
    async (code: string) => {
      if (!session?.access_token) return;
      setIsConnecting(true);
      try {
        const { error } = await supabase.functions.invoke("strava-callback", {
          body: { code },
        });
        if (error) throw error;
        toast.success("Strava connected successfully!");
        await refetchStatus();
        await syncActivities();
      } catch (err) {
        console.error("Strava callback error:", err);
        toast.error("Failed to connect Strava");
      } finally {
        setIsConnecting(false);
      }
    },
    [session]
  );

  const syncActivities = useCallback(async () => {
    if (!session?.access_token) return;
    setIsSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke("strava-sync");
      if (error) throw error;
      toast.success(`Synced ${data.synced} activities from Strava`);
      await refetchStatus();
      queryClient.invalidateQueries({ queryKey: ["triathlon-sessions"] });
    } catch (err) {
      console.error("Strava sync error:", err);
      toast.error("Failed to sync Strava activities");
    } finally {
      setIsSyncing(false);
    }
  }, [session, queryClient]);

  return {
    hasCredentials,
    isConnected,
    lastSynced,
    isSyncing,
    isConnecting,
    isSavingCreds,
    connectStrava,
    handleOAuthCallback,
    syncActivities,
    saveCredentials,
  };
}
