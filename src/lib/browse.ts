import { Prisma } from "@prisma/client";
import prisma from "./prisma";
import { publicWhere, postInclude } from "./publishing";
import { articleCountry } from "./article-country";
export type SearchParams = Record<string, string | string[] | undefined>;
export const postsPerPage = 9;
export const param = (params: SearchParams, key: string) =>
  typeof params[key] === "string" ? (params[key] as string) : "";
export async function browsePosts(
  params: SearchParams = {},
  scope?: { category?: string; tag?: string },
) {
  const pageValue = Number(param(params, "page") || 1);
  const page =
    Number.isSafeInteger(pageValue) && pageValue > 0 && pageValue <= 100000
      ? pageValue
      : 1;
  const where: Prisma.PostWhereInput = publicWhere();
  const q = param(params, "q").trim().slice(0, 200);
  if (q) {
    const ids = await prisma.$queryRaw<
      { id: number }[]
    >`SELECT id FROM "Post" WHERE status='PUBLISHED' AND deleted_at IS NULL AND published_at <= (now() AT TIME ZONE 'UTC') AND to_tsvector('english', coalesce(title, '') || ' ' || coalesce(excerpt, '') || ' ' || body) @@ websearch_to_tsquery('english', ${q})`;
    where.id = { in: ids.map((row) => row.id) };
  }
  const category = scope?.category || param(params, "category");
  if (category) where.category = { slug: category };
  const tag = scope?.tag || param(params, "tag");
  if (tag) where.tags = { some: { tag: { slug: tag } } };
  const country = param(params, "country").trim();
  const articleCountries = prisma.post
    .findMany({
      where: { ...publicWhere(), contentType: "ARTICLE" },
      select: { id: true, title: true },
    })
    .then((articles) =>
      articles.map(({ id, title }) => ({
        id,
        country: articleCountry(title),
      })),
    );
  if (country) {
    where.OR = [
      { jobDetails: { country: { equals: country, mode: "insensitive" } } },
      {
        id: {
          in: (await articleCountries)
            .filter(
              (article) =>
                article.country?.toLowerCase() === country.toLowerCase(),
            )
            .map((article) => article.id),
        },
      },
    ];
  }
  const age = param(params, "posted");
  if (age === "7" || age === "30") {
    where.publishedAt = {
      lte: new Date(),
      gte: new Date(Date.now() - Number(age) * 86400000),
    };
  }
  const sort = param(params, "sort") === "oldest" ? "asc" : "desc";
  const [posts, total, categories, tags, countries, articleLocations] =
    await Promise.all([
      prisma.post.findMany({
        where,
        include: postInclude,
        orderBy: [{ publishedAt: sort }, { id: sort }],
        skip: (page - 1) * postsPerPage,
        take: postsPerPage,
      }),
      prisma.post.count({ where }),
      prisma.category.findMany({ orderBy: { name: "asc" } }),
      prisma.tag.findMany({ orderBy: { name: "asc" } }),
      prisma.jobDetails.findMany({
        where: { post: publicWhere(), country: { not: null } },
        distinct: ["country"],
        select: { country: true },
        orderBy: { country: "asc" },
      }),
      articleCountries,
    ]);
  return {
    posts,
    total,
    page,
    totalPages: Math.ceil(total / postsPerPage),
    categories,
    tags,
    countries: [
      ...new Set(
        [
          ...countries.map((row) => row.country),
          ...articleLocations.map((article) => article.country),
        ].filter((name): name is string => Boolean(name)),
      ),
    ].sort((a, b) => a.localeCompare(b, "en")),
  };
}
