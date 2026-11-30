import { getSiteSettings } from "@repo/db/server";
import { Rail } from "@/components/rail";
import { requireAdmin } from "@/lib/auth";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { db } = await requireAdmin();
  const settings = await getSiteSettings(db);

  return (
    <div className="lg:grid lg:min-h-svh lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <Rail
        siteName={settings.site_name}
        webUrl={process.env.SITE_URL ?? "http://localhost:3000"}
        lastSync={settings.last_github_sync_at}
        login={settings.github_username}
      />
      <main id="main" className="min-w-0 pb-24">
        {children}
      </main>
    </div>
  );
}
