// FIVE26 — envoi des notifications push (Web Push / VAPID).
// Appelée par la base (jeton interne) ou par l'app pour une notification de test (clé appareil du joueur).
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-five-token", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (s: number, b: unknown) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out(405, { error: "POST" });
  let p: any; try { p = await req.json(); } catch { return out(400, { error: "json" }); }

  const { data: cfg } = await db.from("five_config").select("k,v");
  const C = Object.fromEntries((cfg || []).map((r: any) => [r.k, r.v]));
  if (!C.vapid_private) return out(500, { error: "config" });
  webpush.setVapidDetails("mailto:five26@example.com", C.vapid_public, C.vapid_private);

  let club: string, players: string[] | null, title: string, body: string, url = "/#five";
  if (p.test) {
    // Test : le joueur s'envoie une notification à lui-même.
    const { data: w } = await db.rpc("five_who", { k: String(p.k || ""), c: String(p.c || "") });
    const who = Array.isArray(w) ? w[0] : w;
    if (!who || !who.player) return out(403, { error: "denied" });
    club = p.c; players = [who.player]; title = "FIVE26"; body = "Notifications activées. Tu seras prévenu des convocations, des votes et des résultats.";
  } else {
    if (!C.push_token || req.headers.get("x-five-token") !== C.push_token) return out(403, { error: "denied" });
    club = String(p.club); players = Array.isArray(p.players) ? p.players.map(String) : null;
    title = String(p.title || "FIVE26").slice(0, 80); body = String(p.body || "").slice(0, 200); url = String(p.url || url);
  }

  let q = db.from("five_push_subs").select("endpoint,p256dh,auth").eq("club", club);
  if (players) q = q.in("player", players);
  const { data: subs } = await q;
  const payload = JSON.stringify({ title, body, url });
  let sent = 0; const gone: string[] = [];
  await Promise.all((subs || []).map(async (s: any) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: "high" }); sent++; }
    catch (e: any) { if (e && (e.statusCode === 404 || e.statusCode === 410)) gone.push(s.endpoint); }
  }));
  if (gone.length) await db.from("five_push_subs").delete().in("endpoint", gone);
  return out(200, { sent, removed: gone.length });
});
