import Link from "next/link";

export function PolicySupplement({ slug }: { slug: string }) {
  if (slug === "privacy-policy") {
    return (
      <section className="rich-content" aria-label="Advertising and privacy choices">
        <h2>Advertising cookies and your choices</h2>
        <p>
          If Workboard enables Google AdSense, third-party vendors, including
          Google, may use cookies to serve ads based on earlier visits to
          Workboard or other websites. Google and its advertising partners may
          use advertising cookies to personalize the ads you see.
        </p>
        <p>
          You can opt out of personalized Google ads through{" "}
          <a href="https://myadcenter.google.com/">Google My Ad Center</a>.
          Workboard&apos;s cookie settings let you review and change your choices
          when the consent controls are available. You can also manage cookies
          through your browser settings and learn about opt-out choices for
          participating vendors at{" "}
          <a href="https://optout.aboutads.info/">YourAdChoices</a>.
        </p>
        <h2>Questions about your information</h2>
        <p>
          Use the <Link href="/contact" prefetch={false}>contact form</Link> to ask about information
          you have shared with Workboard. Include only what we need to
          identify your request. Submit application documents directly through
          the employer&apos;s official application channel.
        </p>
      </section>
    );
  }

  if (slug === "disclaimer") {
    return (
      <section className="rich-content" aria-label="Using listings and career guides">
        <h2>Check the original listing before applying</h2>
        <p>
          Career guides describe roles and ways to research them. A guide does
          not confirm that an employer is hiring. Where a listing links to an
          application, confirm the employer, closing date, pay, contract terms,
          and application process at the original source before making plans.
        </p>
        <h2>Pay, permits, and eligibility</h2>
        <p>
          Pay and work authorization requirements can change and depend on
          your circumstances. Confirm compensation with the employer and
          check the appropriate government authority for current permit and
          eligibility requirements before spending money or making travel plans.
        </p>
        <h2>Report inaccurate information</h2>
        <p>
          If an application link is broken, a listing has expired, or someone
          requests a suspicious payment, use the report link on the listing
          or <Link href="/contact" prefetch={false}>contact Workboard</Link> with the page URL.
          Leave identity documents and payment details out of your report.
        </p>
      </section>
    );
  }

  return null;
}
