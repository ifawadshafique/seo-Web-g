import { ui } from "./ui-text";

export const contactPageDefaults = {
  slug: "contact",
  title: ui.contact,
  status: "PUBLISHED",
  metaTitle: "Contact Workboard | Submit a Job or Report an Issue",
  metaDesc:
    "Contact Workboard to submit a vacancy, ask about a listing, or report incorrect information and broken application links.",
  body: `<p>${ui.contactIntro}</p>
<h2>Want to post a job?</h2>
<p>Use the form below to send the job title, company name, location or remote status, job description, application instructions, and any closing date. We’ll review the details before posting the job.</p>
<p>Include a link to the specific vacancy on the employer’s website or authorized recruitment portal. Tell us who is hiring, where the role is based, and how applicants can verify that it is still open.</p>
<p>To report an incorrect listing, include its Workboard URL and explain what needs to be corrected. Keep personal documents and payment details out of the message.</p>`,
} as const;
