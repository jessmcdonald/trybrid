import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const DISCIPLINE_MAP: Record<string, string> = {
  Run: "run",
  Ride: "bike",
  Swim: "swim",
  VirtualRun: "run",
  VirtualRide: "bike",
};

async function refreshStravaToken(
  refreshToken: string,
  clientId: string,
  clientSecret: string
) {
  const res = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Token refresh failed: ${JSON.stringify(data)}`);
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } =
      await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claimsData.claims.sub as string;

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get user's Strava credentials and tokens
    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .select(
        "strava_client_id, strava_client_secret, strava_access_token, strava_refresh_token, strava_token_expires_at"
      )
      .eq("user_id", userId)
      .single();

    if (profileError || !profile?.strava_access_token) {
      return new Response(
        JSON.stringify({ error: "Strava not connected" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!profile.strava_client_id || !profile.strava_client_secret) {
      return new Response(
        JSON.stringify({ error: "Strava credentials missing" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let accessToken = profile.strava_access_token;

    // Refresh if expired
    const expiresAt = new Date(profile.strava_token_expires_at).getTime();
    if (Date.now() >= expiresAt) {
      const refreshed = await refreshStravaToken(
        profile.strava_refresh_token,
        profile.strava_client_id,
        profile.strava_client_secret
      );
      accessToken = refreshed.access_token;

      await adminClient
        .from("profiles")
        .update({
          strava_access_token: refreshed.access_token,
          strava_refresh_token: refreshed.refresh_token,
          strava_token_expires_at: new Date(
            refreshed.expires_at * 1000
          ).toISOString(),
        })
        .eq("user_id", userId);
    }

    // Fetch recent activities (last 30 days, up to 200)
    const after = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
    const activitiesRes = await fetch(
      `https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=200`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    if (!activitiesRes.ok) {
      const errBody = await activitiesRes.text();
      console.error("Strava API error:", errBody);
      return new Response(
        JSON.stringify({ error: "Failed to fetch Strava activities" }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const activities = await activitiesRes.json();

    let synced = 0;
    let skipped = 0;

    for (const activity of activities) {
      const discipline = DISCIPLINE_MAP[activity.type];
      if (!discipline) {
        skipped++;
        continue;
      }

      const distanceKm = Math.round((activity.distance / 1000) * 100) / 100;
      const durationMin =
        Math.round((activity.moving_time / 60) * 100) / 100;
      const dateStr = activity.start_date_local
        ? activity.start_date_local.split("T")[0]
        : new Date(activity.start_date).toISOString().split("T")[0];

      const { error: upsertError } = await adminClient
        .from("triathlon_sessions")
        .upsert(
          {
            user_id: userId,
            strava_activity_id: activity.id,
            discipline,
            distance_km: distanceKm,
            duration_minutes: durationMin,
            date: dateStr,
            notes: activity.name || null,
          },
          { onConflict: "strava_activity_id" }
        );

      if (upsertError) {
        console.error("Upsert error for activity", activity.id, upsertError);
        skipped++;
      } else {
        synced++;
      }
    }

    // Update last synced
    await adminClient
      .from("profiles")
      .update({ strava_last_synced: new Date().toISOString() })
      .eq("user_id", userId);

    return new Response(
      JSON.stringify({
        success: true,
        synced,
        skipped,
        total: activities.length,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("strava-sync error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
