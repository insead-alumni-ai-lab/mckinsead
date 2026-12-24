import { Link, useSearchParams } from "react-router-dom";
import { SignUp } from "@/components/SignUp";
import { TestUserLoginSection } from "@/components/TestUserLoginSection";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n";
import { safeNextPath, withNext } from "@/lib/returnPath";

export function SignupPage() {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const next = safeNextPath(searchParams.get("next"));
  return (
    <div className="flex-1 flex items-center justify-center p-4 relative">
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute top-0 right-1/4 size-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 size-96 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto size-12 rounded-xl bg-primary flex items-center justify-center mb-4">
            <span className="text-primary-foreground font-bold text-lg">M</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t("public.createAccountTitle")}
          </h1>
          <p className="text-muted-foreground text-sm">
            {t("public.signupSubtitle")}
          </p>
        </div>

        <TestUserLoginSection />
        <SignUp />
        <p className="text-center text-xs text-muted-foreground">
          {t("public.signupLegalPrefix")}{" "}
          <Link to="/cgv" className="underline">
            {t("common.terms")}
          </Link>{" "}
          {t("public.signupLegalAnd")}{" "}
          <Link to="/confidentialite" className="underline">
            {t("common.privacy")}
          </Link>
          .
        </p>

        <p className="text-center text-sm text-muted-foreground">
          {t("public.alreadyAccount")}{" "}
          <Button variant="link" className="p-0 h-auto font-medium" asChild>
            <Link to={withNext("/login", next)}>{t("common.signIn")}</Link>
          </Button>
        </p>
      </div>
    </div>
  );
}
