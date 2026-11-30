import { currentAdmin } from "@/lib/auth";
import { saveMedia } from "@/lib/media";

/** Stores one uploaded file for the signed-in admin and returns its media path. */
export async function POST(request: Request) {
  if (!(await currentAdmin())) return Response.json({ error: "Oturum yok." }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const folder = form?.get("folder");
  if (!(file instanceof File) || typeof folder !== "string") {
    return Response.json({ error: "Dosya eksik." }, { status: 400 });
  }

  try {
    return Response.json({ path: await saveMedia(file, folder) });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Yükleme başarısız." },
      { status: 400 },
    );
  }
}
