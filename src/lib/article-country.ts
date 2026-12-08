import countries from "i18n-iso-countries";
import english from "i18n-iso-countries/langs/en.json";

countries.registerLocale(english);

export function articleCountry(title: string) {
  const location = title
    .match(/\bin[\s,]+([^:|]+)(?:[:|]|$)/i)?.[1]
    ?.trim()
    .replace(/[,.]$/, "")
    .replace(/\s+20\d{2}$/, "");
  if (!location) return undefined;
  if (/^(?:UK|U\.K\.)$/i.test(location)) return "United Kingdom";
  const code = countries.getAlpha2Code(location.replace(/^the\s+/i, ""), "en");
  return code ? countries.getName(code, "en") : undefined;
}
