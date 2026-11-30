import type { Localized } from "@repo/content";
import type { Tables } from "./tables";

export type ProjectImage = Omit<Tables<"project_images">, "alt"> & { alt: Localized<string> };
