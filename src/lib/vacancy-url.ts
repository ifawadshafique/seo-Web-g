export function isGeneralJobPortal(value: string) {
  const url = URL.parse(value);
  if (!url || url.protocol !== "https:") return false;
  if (
    url.hostname === "oferty.praca.gov.pl" &&
    /^#\/listaOfert\/?(?:\?|$)/i.test(url.hash)
  )
    return true;
  const segments = url.pathname.toLowerCase().split("/").filter(Boolean);
  const last = segments.at(-1)?.replace(/\.(?:html?|aspx?)$/, "") ?? "";
  if (
    ["id", "jobid", "job_id", "vacancyid", "vacancy_id", "jk", "gh_jid"].some(
      (key) => url.searchParams.get(key)?.trim(),
    )
  )
    return false;

  return (
    !last ||
    /^(?:home|accueil|index|jobs?|careers?|vacancies|search|recherche|list|listings|job-search|jobs-search|jobsearch|job-listings|job-list|joboffers|job-offers|job-vacancies|offres|offres-emploi|praca)$/.test(
      last,
    )
  );
}
