import { z } from "zod";
import { cleanBody } from "./content-validation";
import prisma from "./prisma";

export const pageInput = z.object({
  slug: z.enum(["about", "contact", "privacy-policy", "terms", "disclaimer"]),
  title: z.string().trim().min(1).max(200),
  body: z.string().max(100000),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  metaTitle: z.string().max(200).default(""),
  metaDesc: z.string().max(500).default(""),
});

export function savePage(input: unknown, actorId: number, draftOnly = false) {
  const { slug, ...data } = pageInput.parse(input);
  data.body = cleanBody(data.body);
  if (draftOnly) data.status = "DRAFT";

  return prisma.$transaction(async (tx) => {
    // The slug registry reserves slugs on INSERT, even for a native upsert.
    // Serialize creation for this slug and update existing pages in place.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(83147, hashtext(${slug}))`;
    const existing = await tx.page.findUnique({
      where: { slug },
      select: { id: true },
    });
    const page = existing
      ? await tx.page.update({
          where: { id: existing.id, ...(draftOnly ? { status: "DRAFT" } : {}) },
          data,
        })
      : await tx.page.create({ data: { slug, ...data } });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "PAGE_SAVED",
        entityType: "Page",
        entityId: page.id,
      },
    });
    return page;
  });
}
