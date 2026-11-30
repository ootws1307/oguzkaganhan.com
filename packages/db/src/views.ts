import type { Localized } from "@repo/content";
import type { Tables } from "./tables";

// Rows with their localized jsonb columns typed, as the apps read them.

export type Experience = Omit<Tables<"experiences">, "role" | "description_md"> & {
  role: Localized<string>;
  description_md: Localized<string>;
};

export type SkillGroup = Omit<Tables<"skill_groups">, "name"> & {
  name: Localized<string>;
  skills: Tables<"skills">[];
};
