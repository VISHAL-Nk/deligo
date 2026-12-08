import type { ReactNode } from "react";

/**
 * Minimal, safe Markdown for chat replies: paragraphs, bullet and numbered lists, **bold**,
 * `code` and [links](https://...). Builds React elements (no raw HTML), and only allows
 * http(s) and same-site links.
 */

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

function safeHref(href: string): string | null {
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  try {
    const u = new URL(href);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

function inline(text: string, keyBase: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    const key = `${keyBase}-${i}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={key} className="rounded bg-gray-100 px-1 text-[0.85em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      const href = safeHref(link[2]);
      return href ? (
        <a key={key} href={href} target={href.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer" className="text-blue-600 underline">
          {link[1]}
        </a>
      ) : (
        link[1]
      );
    }
    return part;
  });
}

export function renderChatMarkdown(text: string): ReactNode {
  if (!text) return null;
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/);
  return blocks.map((block, b) => {
    const lines = block.split("\n").filter((l) => l.trim() !== "");
    if (lines.length && lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
      return (
        <ul key={b} className="my-1 list-disc space-y-0.5 pl-5">
          {lines.map((l, i) => (
            <li key={i}>{inline(l.replace(/^\s*[-*•]\s+/, ""), `${b}-${i}`)}</li>
          ))}
        </ul>
      );
    }
    if (lines.length && lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
      return (
        <ol key={b} className="my-1 list-decimal space-y-0.5 pl-5">
          {lines.map((l, i) => (
            <li key={i}>{inline(l.replace(/^\s*\d+[.)]\s+/, ""), `${b}-${i}`)}</li>
          ))}
        </ol>
      );
    }
    return (
      <p key={b} className="my-1 first:mt-0 last:mb-0">
        {lines.map((l, i) => (
          <span key={i}>
            {i > 0 && <br />}
            {inline(l.replace(/^#{1,6}\s+/, ""), `${b}-${i}`)}
          </span>
        ))}
      </p>
    );
  });
}
