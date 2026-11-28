function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** Paragraphs, line breaks, **bold**, and http(s) links. */
export function renderLightMarkdown(source: string): string {
  const escaped = escapeHtml(source.trim());
  const withInline = escaped
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noreferrer noopener" target="_blank">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  const blocks = withInline.split(/\n{2,}/);
  return blocks
    .map((block) => {
      const lines = block.split("\n");
      if (lines.every((line) => line.startsWith("- "))) {
        const items = lines.map((line) => `<li>${line.slice(2)}</li>`).join("");
        return `<ul>${items}</ul>`;
      }
      return `<p>${lines.join("<br />")}</p>`;
    })
    .join("");
}
