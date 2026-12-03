import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabasePublicKey, getSupabaseUrl } from "@/lib/supabase/config";

/**
 * Suppression du compte de l'utilisateur connecté, pour le web et le mobile
 * (exigence Google Play, voir la page /privacy#delete-account).
 *
 * L'identité vient du jeton Supabase envoyé en `Authorization: Bearer`, jamais
 * du corps. Seule la clé service role peut supprimer un utilisateur d'Auth et
 * vider ses fichiers d'un coup : d'où cette route plutôt qu'une fonction SQL.
 *
 * Effets (migration 202612030001) :
 *   - profil, annonces, photos, favoris, documents : supprimés ;
 *   - réservations, paiements, conversations : conservés, la personne y est
 *     remplacée par null (historique de l'autre partie, obligations comptables).
 *
 * Refus tant qu'une réservation est en cours ou à venir, côté voyageur comme
 * côté hôte : on ne laisse pas l'autre partie sans interlocuteur.
 */

const BUCKETS = [
  "listing-photos",
  "listing-virtual-tours",
  "avatars",
  "verification-documents",
] as const;

/** Même règle que le contrôle de conflit au paiement : un `pending_payment` vit une heure. */
const PENDING_PAYMENT_TTL_MS = 60 * 60 * 1000;

const log = (...parts: unknown[]) => console.error("[account-delete]", ...parts);

/** Refus avec un `code` stable, affiché par les clients dans la langue de l'utilisateur. */
const refuse = (code: string, status: number) =>
  NextResponse.json({ code }, { status });

type AdminClient = ReturnType<typeof createAdminClient>;

/** Supprime tous les fichiers rangés sous `{userId}/` dans un bucket. */
async function purgeFolder(admin: AdminClient, bucket: string, userId: string) {
  for (;;) {
    const { data, error } = await admin.storage
      .from(bucket)
      .list(userId, { limit: 1000 });
    if (error) throw new Error(`${bucket} : ${error.message}`);

    const paths = (data ?? [])
      .filter((item) => item.id) // les dossiers n'ont pas d'id
      .map((item) => `${userId}/${item.name}`);
    if (paths.length === 0) return;

    const { error: removeError } = await admin.storage.from(bucket).remove(paths);
    if (removeError) throw new Error(`${bucket} : ${removeError.message}`);
  }
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : null;
  if (!token) return refuse("sign_in", 401);

  const supabase = createClient(getSupabaseUrl(), getSupabasePublicKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token);
  if (authError || !user) return refuse("session_expired", 401);

  const admin = createAdminClient();

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) {
    log("profil :", profileError.message);
    return refuse("server_error", 500);
  }
  // Un administrateur passe par un autre administrateur : le back-office ne
  // doit pas perdre son dernier accès par erreur.
  if (profile?.role === "admin") return refuse("admin_account", 403);

  const today = new Date().toISOString().slice(0, 10);
  const { data: upcoming, error: bookingsError } = await admin
    .from("bookings")
    .select("status, created_at")
    .or(`guest_id.eq.${user.id},host_id.eq.${user.id}`)
    .gte("check_out", today)
    .in("status", ["confirmed", "pending_payment"]);
  if (bookingsError) {
    log("réservations :", bookingsError.message);
    return refuse("server_error", 500);
  }
  const pendingSince = Date.now() - PENDING_PAYMENT_TTL_MS;
  const active = (upcoming ?? []).some(
    (booking) =>
      booking.status === "confirmed" ||
      new Date(booking.created_at).getTime() > pendingSince,
  );
  if (active) return refuse("active_bookings", 409);

  try {
    for (const bucket of BUCKETS) {
      await purgeFolder(admin, bucket, user.id);
    }
  } catch (error) {
    log("fichiers :", error instanceof Error ? error.message : error);
    return refuse("server_error", 500);
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    log("suppression :", deleteError.message);
    return refuse("server_error", 500);
  }

  return NextResponse.json({ ok: true });
}
