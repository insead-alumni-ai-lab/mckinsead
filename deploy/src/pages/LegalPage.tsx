import { Link } from "react-router-dom";
import { useLanguage } from "@/i18n";
import { LEGAL_CONTENT, type LegalDoc } from "@/lib/legalContent";

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const { lang } = useLanguage();
  const content = LEGAL_CONTENT[lang][doc];
  const links: { doc: LegalDoc; label: string; to: string }[] =
    lang === "fr"
      ? [
          { doc: "terms", label: "CGV", to: "/cgv" },
          { doc: "privacy", label: "Confidentialité", to: "/confidentialite" },
          { doc: "legal", label: "Mentions légales", to: "/mentions-legales" },
        ]
      : [
          { doc: "terms", label: "Terms", to: "/terms" },
          { doc: "privacy", label: "Privacy", to: "/privacy" },
          { doc: "legal", label: "Legal notice", to: "/legal" },
        ];
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10">
      <nav className="mb-8 flex gap-4 text-sm">
        {links.map(l => (
          <Link
            key={l.doc}
            to={l.to}
            className={
              l.doc === doc
                ? "font-semibold underline underline-offset-4"
                : "text-muted-foreground hover:underline"
            }
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <h1 className="font-display text-3xl font-semibold tracking-tight">
        {content.title}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">{content.updated}</p>
      <p className="mt-6 leading-relaxed">{content.intro}</p>
      {content.sections.map(section => (
        <section key={section.heading} className="mt-8">
          <h2 className="text-lg font-semibold">{section.heading}</h2>
          {section.body.map((paragraph, i) => (
            <p key={i} className="mt-3 leading-relaxed text-foreground/90">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}
