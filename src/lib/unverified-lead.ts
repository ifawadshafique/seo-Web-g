export const unverifiedLeadPrefixes = [
  "unverified role lead",
  "<p>unverified role lead",
  "<p><strong>unverified role lead",
  "<h2>unverified role lead",
];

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
