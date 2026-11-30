/**
 * Public URL of an uploaded file. Read as a literal `process.env.NEXT_PUBLIC_*`
 * so Next.js can inline it for the browser.
 */
export function mediaUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_MEDIA_URL;
  if (!base) throw new Error("Missing NEXT_PUBLIC_MEDIA_URL");
  return `${base.replace(/\/$/, "")}/${path.split("/").map(encodeURIComponent).join("/")}`;
}
