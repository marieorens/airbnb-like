import { getTranslations } from "next-intl/server";

import EmptyState from "@/components/EmptyState";
import { getCurrentUser } from "@/services/user";
import DeleteAccountClient from "./_components/DeleteAccountClient";

/**
 * Suppression du compte (exigence Google Play). Ouverte à tout utilisateur
 * connecté, même au profil incomplet : elle n'est donc pas dans les routes
 * protégées du middleware.
 */
export default async function DeleteAccountPage() {
  const t = await getTranslations("deleteAccount");
  const user = await getCurrentUser();

  if (!user) {
    return <EmptyState title={t("signInRequired")} subtitle={t("signInPrompt")} />;
  }

  return (
    <section className="mx-auto w-full max-w-2xl px-4 sm:px-8">
      <div className="rounded-[24px] border border-neutral-200 bg-white p-5 shadow-sm md:p-8">
        <h1 className="text-3xl font-black leading-tight text-neutral-950">{t("title")}</h1>
        <p className="mt-3 text-sm font-medium leading-6 text-neutral-500">{t("intro")}</p>

        <h2 className="mt-6 text-base font-black text-neutral-950">{t("deletedTitle")}</h2>
        <p className="mt-1 text-sm font-medium leading-6 text-neutral-500">{t("deletedText")}</p>

        <h2 className="mt-5 text-base font-black text-neutral-950">{t("keptTitle")}</h2>
        <p className="mt-1 text-sm font-medium leading-6 text-neutral-500">{t("keptText")}</p>

        <h2 className="mt-5 text-base font-black text-neutral-950">{t("blockedTitle")}</h2>
        <p className="mt-1 text-sm font-medium leading-6 text-neutral-500">{t("blockedText")}</p>

        <DeleteAccountClient email={user.email ?? ""} />
      </div>
    </section>
  );
}
