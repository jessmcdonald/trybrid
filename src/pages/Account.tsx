import { motion } from "framer-motion";
import { User, RefreshCw, Link2, LogOut } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useStravaIntegration } from "@/hooks/useStravaIntegration";
import { useSearchParams } from "react-router-dom";
import { useEffect } from "react";
import { formatDistanceToNow, parseISO } from "date-fns";
import StravaSetupForm from "@/components/StravaSetupForm";
import { Button } from "@/components/ui/button";

const Account = () => {
  const { user, signOut } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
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
  } = useStravaIntegration();

  useEffect(() => {
    const code = searchParams.get("code");
    if (code) {
      searchParams.delete("code");
      searchParams.delete("scope");
      setSearchParams(searchParams, { replace: true });
      handleOAuthCallback(code);
    }
  }, [searchParams]);

  return (
    <div className="p-6 space-y-8 max-w-2xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <h1 className="text-5xl md:text-6xl text-foreground">Account</h1>
        <p className="text-muted-foreground mt-2 font-medium">
          Manage your profile and integrations
        </p>
      </motion.div>

      {/* Profile */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.3 }}
        className="bg-card border border-border rounded-lg p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Profile</h2>
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="h-6 w-6 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-foreground font-semibold truncate">{user?.email}</p>
            <p className="text-xs text-muted-foreground">
              Member since {user?.created_at ? formatDistanceToNow(parseISO(user.created_at), { addSuffix: true }) : "—"}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Strava Integration */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.3 }}
        className="bg-card border border-border rounded-lg p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Strava Integration</h2>
        {!hasCredentials ? (
          <StravaSetupForm onSave={saveCredentials} isSaving={isSavingCreds} />
        ) : (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-md bg-[#FC4C02]/10 flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-[#FC4C02]">
                  <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169" />
                </svg>
              </div>
              {isConnected ? (
                <div>
                  <p className="text-sm text-foreground font-medium">Strava connected</p>
                  {lastSynced && (
                    <p className="text-xs text-muted-foreground">
                      Last synced {formatDistanceToNow(parseISO(lastSynced), { addSuffix: true })}
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <p className="text-sm text-foreground font-medium">Strava ready</p>
                  <p className="text-xs text-muted-foreground">
                    Credentials saved — authorize to import activities
                  </p>
                </div>
              )}
            </div>
            {isConnected ? (
              <Button
                size="sm"
                variant="outline"
                onClick={syncActivities}
                disabled={isSyncing}
                className="gap-2"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                {isSyncing ? "Syncing…" : "Sync Now"}
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={connectStrava}
                disabled={isConnecting}
                className="gap-2 bg-[#FC4C02] hover:bg-[#FC4C02]/90 text-white"
              >
                <Link2 className="h-3.5 w-3.5" />
                {isConnecting ? "Connecting…" : "Connect"}
              </Button>
            )}
          </div>
        )}
      </motion.div>

      {/* Sign Out */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.3 }}
      >
        <Button
          variant="outline"
          onClick={signOut}
          className="gap-2 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </motion.div>
    </div>
  );
};

export default Account;
