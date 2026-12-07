import { cache } from "react";
import { connection } from "next/server";
import { pageMetadata } from "@/lib/seo";
import { contactPageDefaults } from "@/lib/contact-page";
import prisma from "@/lib/prisma";
import { cleanBody } from "@/lib/content-validation";
import { ContactForm } from "./form";

const publishedContact = cache(() =>
  prisma.page.findFirst({ where: { slug: "contact", status: "PUBLISHED" } }),
);

export async function generateMetadata() {
  await connection();
  const page = await publishedContact();
  return pageMetadata({
    title: page?.metaTitle?.trim() || contactPageDefaults.metaTitle,
    description: page?.metaDesc?.trim() || contactPageDefaults.metaDesc,
    path: "/contact",
  });
}

export default async function Page() {
  await connection();
  const page = (await publishedContact()) ?? contactPageDefaults;
  return (
    <main className="public-main static-page">
      <h1>{page.title}</h1>
      <div
        className="rich-content"
        dangerouslySetInnerHTML={{ __html: cleanBody(page.body) }}
      />
      <ContactForm />
    </main>
  );
}
