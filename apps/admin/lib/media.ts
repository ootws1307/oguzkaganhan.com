import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

// Uploaded files live on a disk volume. The admin writes them here; the web
// server (Caddy) serves the same folder read-only at NEXT_PUBLIC_MEDIA_URL.

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Folders the panel uploads into: site, cv, projects/covers, projects/<uuid>. */
const FOLDER =
  /^(site|cv|projects\/covers|projects\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

type Kind = { ext: string; image: boolean };

/** The file type from its first bytes, never from the name or the browser's claim. */
function sniff(bytes: Uint8Array): Kind | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", image: true };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return { ext: "jpg", image: true };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", image: true };
  if (ascii(4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(8, 12)))
    return { ext: "avif", image: true };
  if (ascii(0, 5) === "%PDF-") return { ext: "pdf", image: false };
  return null;
}

function mediaDir(): string {
  const dir = process.env.MEDIA_DIR;
  if (!dir) throw new Error("Missing MEDIA_DIR");
  return path.resolve(dir);
}

/** Resolves a stored path inside the media folder, refusing anything that escapes it. */
function resolveInside(relative: string): string {
  const root = mediaDir();
  const full = path.resolve(root, relative);
  if (!full.startsWith(root + path.sep)) throw new Error("Geçersiz dosya yolu.");
  return full;
}

export async function saveMedia(file: File, folder: string): Promise<string> {
  if (!FOLDER.test(folder)) throw new Error("Geçersiz klasör.");
  if (file.size === 0) throw new Error("Dosya boş.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Dosya 10 MB'tan büyük olamaz.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) throw new Error("Yalnızca PNG, JPEG, WebP, AVIF görsel ya da PDF yüklenebilir.");
  if (folder === "cv" ? kind.image : !kind.image) {
    throw new Error(
      folder === "cv" ? "CV bir PDF olmalı." : "Buraya yalnızca görsel yüklenebilir.",
    );
  }

  const relative = `${folder}/${randomUUID()}.${kind.ext}`;
  const full = resolveInside(relative);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes, { flag: "wx" });
  return relative;
}

/** Deletes stored files; a file that is already gone is not an error. */
export async function removeMedia(paths: string[]): Promise<void> {
  await Promise.all(
    paths.map(async (p) => {
      try {
        await unlink(resolveInside(p));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }),
  );
}
