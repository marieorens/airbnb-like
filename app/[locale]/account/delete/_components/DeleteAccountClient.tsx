"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/browser";

/** Codes renvoyés par `POST /api/account/delete`, traduits ici. */
const KNOWN_ERRORS = ["active_bookings", "admin_account", "session_expired", "sign_in"] as const;
type KnownError = (typeof KNOWN_ERRORS)[number];

const isKnownError = (code: unknown): code is KnownError =>
  KNOWN_ERRORS.some((known) => known === code);

export default function DeleteAccountClient({ email }: { email: string }) {
  const t = useTranslations("deleteAccount");
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onDelete = async () => {
    setPending(true);
    setError(null);
    const supabase = createClient();

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        setError(t("errors.session_expired"));
        return;
      }

      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { code?: unknown } | null;
        setError(isKnownError(body?.code) ? t(`errors.${body.code}`) : t("errors.server_error"));
        return;
      }

      // L'utilisateur n'existe plus : on efface la session restée dans le navigateur.
      await supabase.auth.signOut({ scope: "local" });
      router.replace("/");
      router.refresh();
    } catch {
      setError(t("errors.server_error"));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="mt-8 border-t border-neutral-200 pt-6">
      {email ? (
        <p className="text-sm font-semibold text-neutral-500">{t("account", { email })}</p>
      ) : null}

      <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm font-semibold text-neutral-800">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[#E11D48]"
        />
        {t("confirm")}
      </label>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={onDelete}
        disabled={!confirmed || pending}
        className="mt-6 h-12 w-full rounded-full bg-[#E11D48] px-6 text-sm font-black text-white transition hover:bg-[#BE123C] disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400"
      >
        {pending ? t("deleting") : t("submit")}
      </button>
    </div>
  );
}
