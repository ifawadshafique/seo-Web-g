"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { ui, templatePages } from "@/lib/ui-text";
import { RichEditor } from "@/components/rich-editor";
import { contactPageDefaults } from "@/lib/contact-page";
type PageData = {
  slug: string;
  title: string;
  body: string;
  status: string;
  metaTitle: string;
  metaDesc: string;
};
function editablePage(
  template: { slug: string; title: string },
  pages: PageData[],
): PageData {
  const page = pages.find((item) => item.slug === template.slug);
  if (
    template.slug === "contact" &&
    (!page || (page.status === "DRAFT" && !page.body.trim()))
  ) {
    return {
      ...contactPageDefaults,
      title: page?.title || contactPageDefaults.title,
      metaTitle: page?.metaTitle || contactPageDefaults.metaTitle,
      metaDesc: page?.metaDesc || contactPageDefaults.metaDesc,
    };
  }
  return page
    ? {
        ...page,
        metaTitle: page.metaTitle ?? "",
        metaDesc: page.metaDesc ?? "",
      }
    : { ...template, body: "", status: "DRAFT", metaTitle: "", metaDesc: "" };
}
export function PagesManager() {
  const [pages, setPages] = useState<PageData[]>([]);
  const [data, setData] = useState<PageData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    api<PageData[]>("/api/admin/pages")
      .then((pages) => {
        setPages(pages);
        setData(editablePage({ slug: "about", title: "About" }, pages));
      })
      .catch((error) => setError(error.message));
  }, []);
  if (!data)
    return error ? (
      <p role="alert" className="error">
        {error}
      </p>
    ) : (
      <p>{ui.loading}</p>
    );
  return (
    <form
      className="panel field-stack"
      onSubmit={async (event) => {
        event.preventDefault();
        if (saving) return;
        setSaving(true);
        setNotice("");
        try {
          const page = await api<PageData>("/api/admin/pages", {
            method: "POST",
            body: JSON.stringify(data),
          });
          setPages((current) => [
            ...current.filter((item) => item.slug !== page.slug),
            page,
          ]);
          setNotice(ui.saved);
          setError("");
        } catch (error) {
          setError((error as Error).message);
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="field-grid">
        <label>
          {ui.pages}
          <select
            value={data.slug}
            disabled={saving}
            onChange={(event) => {
              const template = templatePages.find(
                (page) => page.slug === event.target.value,
              )!;
              setData(editablePage(template, pages));
              setNotice("");
              setError("");
            }}
          >
            {templatePages.map((page) => (
              <option value={page.slug} key={page.slug}>
                {page.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          {ui.title}
          <input
            required
            value={data.title}
            onChange={(event) =>
              setData({ ...data, title: event.target.value })
            }
          />
        </label>
      </div>
      <RichEditor
        key={data.slug}
        value={data.body}
        onChange={(body) =>
          setData((current) =>
            current?.slug === data.slug ? { ...current, body } : current,
          )
        }
      />
      <label>
        {ui.metaTitle}
        <input
          value={data.metaTitle}
          onChange={(event) =>
            setData({ ...data, metaTitle: event.target.value })
          }
        />
      </label>
      <label>
        {ui.metaDescription}
        <textarea
          value={data.metaDesc}
          onChange={(event) =>
            setData({ ...data, metaDesc: event.target.value })
          }
        />
      </label>
      <label>
        {ui.status}
        <select
          value={data.status}
          onChange={(event) => setData({ ...data, status: event.target.value })}
        >
          <option>DRAFT</option>
          <option>PUBLISHED</option>
          <option>ARCHIVED</option>
        </select>
      </label>
      <button className="button" disabled={saving}>
        {ui.save}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="success">
          {notice}
        </p>
      )}
    </form>
  );
}
