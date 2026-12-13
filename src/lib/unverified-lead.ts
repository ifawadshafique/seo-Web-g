export const unverifiedLeadPrefixes = [
  "unverified role lead",
  "<p>unverified role lead",
  "<p><strong>unverified role lead",
  "<h2>unverified role lead",
];

export function publicPostTitle(post: {
  title: string;
  body: string;
  excerpt: string | null;
  contentType: string;
}, preferredTitle = post.title) {
  const guideTitle = /\brequired in\b/i.test(post.title) &&
    (isUnverifiedLead(post) || /vacancies are not confirmed/i.test(post.body));

  return guideTitle
    ? post.title.replace(/\s+required in\s+(.+)$/i, " in $1 | Career Guide")
    : preferredTitle;
}

export function isUnverifiedLead(post: {
  contentType: string;
  body: string;
  excerpt: string | null;
}) {
  return (
    post.contentType === "JOB" &&
    unverifiedLeadPrefixes.some(
      (prefix) =>
        post.body.toLowerCase().startsWith(prefix) ||
        post.excerpt?.toLowerCase().startsWith(prefix),
    )
  );
}
