import { OptimizedImage as Image } from "./optimized-image";
/* eslint-disable @next/next/no-html-link-for-pages -- Public pages use full-document navigation. */
import { cleanBody } from "@/lib/content-validation";
import { DomUtils, parseDocument } from "htmlparser2";

function aboutBody(body: string) {
  const document = parseDocument(cleanBody(body));
  for (const link of DomUtils.getElementsByTagName(
    "a",
    document.children,
    true,
  )) {
    // Older saved pages had their mailto destinations removed on save.
    const label = DomUtils.textContent(link).trim();
    if (
      !link.attribs.href &&
      /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(label)
    ) {
      link.attribs.href =
        "mailto:" + encodeURIComponent(label).replace("%40", "@");
    }
  }
  return DomUtils.getInnerHTML(document);
}

const steps = [
  [
    "Search for jobs",
    "Use keywords, country, and category to narrow your search.",
  ],
  [
    "Read the listing",
    "Check the employer, location, requirements, and closing date.",
  ],
  [
    "Verify the source",
    "Confirm the opening on the employer or recruiter’s official site.",
  ],
  [
    "Apply directly",
    "Follow the application instructions from the original source.",
  ],
];

const questions = [
  [
    "Do I need an account to browse jobs?",
    "You can browse and search public listings without an account.",
  ],
  [
    "Can I apply or upload a CV on Workboard?",
    "Follow the application link on the listing. The employer or recruiter handles applications and documents.",
  ],
  [
    "How do I check if a job is still open?",
    "Check the closing date and confirm availability with the employer or recruitment agency.",
  ],
  [
    "Can employers submit a vacancy?",
    "Yes. Send the vacancy details and application link through the Contact page for review.",
  ],
];

export function AboutView({ title, body }: { title: string; body: string }) {
  return (
    <main className="public-main portal-about">
      <section className="portal-jobs-heading">
        <h1>About Us</h1>
      </section>
      <div className="about-container">
        <section>
          <div className="about-intro">
            <h2>Find work wherever you’re looking</h2>
            <p>
              Workboard is an independent directory for overseas job listings
              and career guides. Use guides to research a role and use the
              original employer or recruitment portal to confirm and apply for
              a vacancy.
            </p>
            <p>
              If a source has changed, an application link is broken, or a
              role has closed, use the report link on the listing or contact
              Workboard with the page URL and the correction.
            </p>
          </div>
          <Image
            className="about-photo"
            src="/workboard-about.webp"
            alt="Job seekers reviewing information together at a table"
            width={1440}
            height={620}
            sizes="(max-width: 1344px) 90vw, 1210px"
          />
        </section>
        <section className="about-steps">
          <h2>How it works</h2>
          <div className="about-step-grid">
            {steps.map(([heading, description]) => (
              <div key={heading}>
                <h3>{heading}</h3>
                <p>{description}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="about-cta">
          <h2>Explore open opportunities</h2>
          <a className="button" href="/search">
            Browse jobs
          </a>
          <a className="button secondary" href="/contact">
            Submit a job
          </a>
        </section>
        <section className="about-faq">
          <h2>Frequently asked questions</h2>
          {questions.map(([question, answer], index) => (
            <details key={question} open={index === 0}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
        <section className="about-published">
          <h2>{title}</h2>
          <div
            className="rich-content"
            dangerouslySetInnerHTML={{ __html: aboutBody(body) }}
          />
        </section>
      </div>
    </main>
  );
}
