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
    [...url.searchParams].some(([key, value]) =>
      /^(?:id|job_?id|vacancy_?id|jk|gh_jid)$/i.test(key) && Boolean(value.trim()),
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

// Article content has no analytics attributes. Match only a known search endpoint.
export function isArticleJobSearch(url: URL) {
  return (url.hostname === "www.workforceaustralia.gov.au" ||
    url.hostname === "workforceaustralia.gov.au") &&
    /^\/individuals\/jobs\/search\/?$/i.test(url.pathname) &&
    isGeneralJobPortal(url.href);
}
