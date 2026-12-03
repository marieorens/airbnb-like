"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import CitySelect from "@/components/inputs/CitySelect";
import countries from "@/data/countries.json";

/**
 * Champs « Pays » et « Ville » des filtres du catalogue, envoyés avec le
 * formulaire GET. La liste des villes suit le pays choisi ; changer de pays
 * oublie la ville.
 */
const CityField = ({
  country: initialCountry,
  value,
  labelClassName,
  controlClassName,
}: {
  country?: string;
  value?: string;
  labelClassName: string;
  controlClassName: string;
}) => {
  const t = useTranslations("catalogue.advanced");
  const locale = useLocale();
  const [country, setCountry] = useState(initialCountry ?? "");
  const [city, setCity] = useState(value);

  // Noms affichés dans la langue de l'interface ; la valeur reste le nom anglais stocké.
  const options = useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: "region" });
    return (countries as { value: string; label: string }[])
      .map((item) => ({ value: item.label, name: names.of(item.value) ?? item.label }))
      .sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [locale]);

  return (
    <>
      <label className="block">
        <span className={labelClassName}>{t("country")}</span>
        <select
          name="country"
          value={country}
          onChange={(event) => {
            setCountry(event.target.value);
            setCity(undefined);
          }}
          className={controlClassName}
        >
          <option value="">{t("allCountries")}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className={labelClassName}>{t("city")}</span>
        {country ? (
          <CitySelect
            country={country}
            name="city"
            value={city}
            onChange={setCity}
            className={controlClassName}
            labels={{
              allCities: t("allCities"),
              citiesWithListings: t("citiesWithListings"),
              otherCities: t("otherCities"),
              citiesLoading: t("citiesLoading"),
              cityCount: (count) => t("cityCount", { count }),
            }}
          />
        ) : (
          <select disabled className={`${controlClassName} opacity-60`}>
            <option>{t("chooseCountryFirst")}</option>
          </select>
        )}
      </label>
    </>
  );
};

export default CityField;
