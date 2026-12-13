import { describe, expect, it, vi } from "vitest";
import { optimizeBodyImages } from "./render-body";
import { cleanBody } from "./content-validation";

describe("public body links", () => {
  it("opens related job URLs while preserving fragment and email behavior", () => {
    const html = optimizeBodyImages(
      '<a href="/another-job">Apply for another job</a><a href="#details">Details</a><a href="mailto:jobs@example.com">Email</a>',
      true,
    );
    expect(html).toContain('href="/another-job" rel="noopener noreferrer" target="_blank"');
    expect(html.match(/target="_blank"/g)).toHaveLength(1);
  });

  it("preserves contact emails and crawlable internal links", () => {
    const html = cleanBody(
      '<a href="mailto:hello@example.com">Email</a> <a href="/search">Jobs</a> <a href="javascript:alert(1)">Unsafe</a>',
    );
    expect(html).toContain('href="mailto:hello@example.com"');
    expect(html).toContain('href="/search" rel="noopener noreferrer"');
    expect(html).not.toContain("javascript:");
  });

  it("opens external links in a new tab while keeping internal links in place", () => {
    vi.stubEnv("SITE_URL", "https://www.workboardjobs.com");
    try {
      const html = optimizeBodyImages(
        '<p><a href="https://www.mol.gov.om/">Source</a> <a href="/jobs">Jobs</a> <a href="https://www.workboardjobs.com/jobs">Browse</a></p>',
      );
      expect(html).toContain(
        '<a href="https://www.mol.gov.om/" rel="nofollow noopener noreferrer" target="_blank">Source</a>',
      );
      expect(html.match(/target="_blank"/g)).toHaveLength(1);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
