import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

type PrivacySection = {
  id: string;
  title: string;
  paragraphs: string[];
  items: string[];
};

type PageParams = { params: { locale: string } };

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
  const t = await getTranslations({ locale: params.locale, namespace: "privacy" });
  return { title: t("metaTitle") };
}

/**
 * Politique de confidentialité, publique (sans connexion).
 *
 * Son URL est déclarée dans la Play Console et ouverte depuis l'onglet Profil
 * du mobile. L'ancre `#delete-account` décrit la suppression du compte.
 */
export default async function PrivacyPage({ params }: PageParams) {
  const t = await getTranslations({ locale: params.locale, namespace: "privacy" });
  const sections = t.raw("sections") as PrivacySection[];

  return (
    <article className="mx-auto w-full max-w-3xl px-4 sm:px-8">
      <h1 className="text-3xl font-black leading-tight text-neutral-950 md:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm font-bold text-neutral-400">{t("updated")}</p>
      <p className="mt-6 text-base leading-7 text-neutral-600">{t("intro")}</p>

      {sections.map((section) => (
        <section key={section.id} id={section.id} className="mt-10 scroll-mt-28">
          <h2 className="text-xl font-black text-neutral-950">{section.title}</h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="mt-3 text-base leading-7 text-neutral-600">
              {paragraph}
            </p>
          ))}
          {section.items.length > 0 ? (
            <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-7 text-neutral-600">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </article>
  );
}
