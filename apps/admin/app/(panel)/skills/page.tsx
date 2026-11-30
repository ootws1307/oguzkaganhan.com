import { getSkillGroups } from "@repo/db/server";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { requireAdmin } from "@/lib/auth";
import { SkillsEditor } from "./skills-editor";

export const metadata: Metadata = { title: "Yetenekler" };

export default async function SkillsPage() {
  const { db } = await requireAdmin();
  const groups = await getSkillGroups(db);

  return (
    <>
      <PageHeader
        title="Yetenekler"
        description="Her grup sitede kendi başlığıyla bir satır olur. Değişiklikler anında kaydedilir."
      />
      <div className="px-5 py-6 sm:px-8">
        <SkillsEditor initial={groups} />
      </div>
    </>
  );
}
