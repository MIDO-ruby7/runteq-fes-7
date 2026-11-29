const HASHTAG = "#RUNTEQ祭";

export function entryShareText(appName: string): string {
  return `第7回RUNTEQ祭に${appName}が応募中！ ${HASHTAG}`;
}

export function siteShareText(): string {
  return `第7回RUNTEQ祭 ${HASHTAG}`;
}

/** X web intent. The URL is a separate parameter, so the text does not repeat it. */
export function xPostIntent(text: string, url: string): string {
  const intent = new URL("https://x.com/intent/post");
  intent.searchParams.set("text", text);
  intent.searchParams.set("url", url);
  return intent.toString();
}
