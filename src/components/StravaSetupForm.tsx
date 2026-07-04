import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link2, Eye, EyeOff } from "lucide-react";

interface StravaSetupFormProps {
  onSave: (clientId: string, clientSecret: string) => Promise<void>;
  isSaving: boolean;
}

const StravaSetupForm = ({ onSave, isSaving }: StravaSetupFormProps) => {
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId.trim() || !clientSecret.trim()) return;
    await onSave(clientId.trim(), clientSecret.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center gap-3 mb-2">
        <div className="h-8 w-8 rounded-md bg-[#FC4C02]/10 flex items-center justify-center">
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-[#FC4C02]">
            <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169" />
          </svg>
        </div>
        <div>
          <p className="text-sm text-foreground font-medium">Connect Strava</p>
          <p className="text-xs text-muted-foreground">
            Enter your Strava API credentials from{" "}
            <a
              href="https://www.strava.com/settings/api"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              strava.com/settings/api
            </a>
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="strava-client-id" className="text-xs">
            Client ID
          </Label>
          <Input
            id="strava-client-id"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder="e.g. 12345"
            className="h-9 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="strava-client-secret" className="text-xs">
            Client Secret
          </Label>
          <div className="relative">
            <Input
              id="strava-client-secret"
              type={showSecret ? "text" : "password"}
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              placeholder="Your client secret"
              className="h-9 text-sm pr-9"
            />
            <button
              type="button"
              onClick={() => setShowSecret(!showSecret)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showSecret ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="text-xs text-muted-foreground">
        Set your <strong>Authorization Callback Domain</strong> to:{" "}
        <code className="bg-secondary px-1.5 py-0.5 rounded text-foreground">
          {window.location.hostname}
        </code>
      </div>

      <Button
        type="submit"
        size="sm"
        disabled={!clientId.trim() || !clientSecret.trim() || isSaving}
        className="gap-2 bg-[#FC4C02] hover:bg-[#FC4C02]/90 text-white"
      >
        <Link2 className="h-3.5 w-3.5" />
        {isSaving ? "Saving…" : "Save & Continue"}
      </Button>
    </form>
  );
};

export default StravaSetupForm;
