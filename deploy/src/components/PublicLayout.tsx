import { Link, Outlet } from "react-router-dom";
import { useLanguage } from "@/i18n";
import { Header } from "./Header";

export function PublicLayout() {
  const { t, lang } = useLanguage();
  const legalLinks =
    lang === "fr"
      ? [
          { to: "/cgv", label: t("common.terms") },
          { to: "/confidentialite", label: t("common.privacy") },
          { to: "/mentions-legales", label: t("common.legalNotice") },
        ]
      : [
          { to: "/terms", label: t("common.terms") },
          { to: "/privacy", label: t("common.privacy") },
          { to: "/legal", label: t("common.legalNotice") },
        ];
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
      <footer className="border-t py-6">
        <div className="container flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>© {new Date().getFullYear()} mckinsead</span>
          <nav className="flex gap-4">
            {legalLinks.map(l => (
              <Link key={l.to} to={l.to} className="hover:underline">
                {l.label}
              </Link>
            ))}
            <a href="mailto:info@mckinsead.com" className="hover:underline">
              info@mckinsead.com
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
