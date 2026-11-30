import { describe, expect, it } from "vitest";
import { renderMarkdown, stripMarkdown } from "./markdown";

describe("markdown", () => {
  it("renders a small subset and strips unsafe links and html", () => {
    const html = renderMarkdown("# 題\n\n**太字** と *斜体*\n\n- 一つ\n\n[安全](https://example.com/a)\n[危険](javascript:alert(1))\n<script>alert(1)</script>");
    expect(html).toContain("<h1>題</h1>");
    expect(html).toContain("<strong>太字</strong>");
    expect(html).toContain("<em>斜体</em>");
    expect(html).toContain("<li>一つ</li>");
    expect(html).toContain('href="https://example.com/a"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
    expect(html).toContain('target="_blank"');
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("strips markers for plain list text", () => {
    expect(stripMarkdown("**こんにちは** [サイト](https://example.com)")).toBe("こんにちは サイト");
  });
});
