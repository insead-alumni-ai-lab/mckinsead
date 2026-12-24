import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * Cabinet wordmark: serif "M" monogram in deep petrol ink with a brass rule,
 * wordmark in the display serif. Used in the public header, the app sidebar
 * and auth screens so the identity is one treatment everywhere.
 */
export function Wordmark({
  className,
  monogramOnly = false,
  tone = "auto",
}: {
  className?: string;
  monogramOnly?: boolean;
  /** "light" for placement on the dark sidebar / ink surfaces. */
  tone?: "auto" | "light";
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 flex-col items-center justify-center rounded-[4px] bg-ink text-[#f5efe3] shadow-sm"
      >
        <span className="font-display text-[17px] leading-none font-semibold">
          M
        </span>
        <span className="mt-[3px] h-px w-3.5 bg-brass" />
      </span>
      {!monogramOnly && (
        <span
          className={cn(
            "font-display text-[19px] leading-none font-semibold tracking-[0.01em]",
            tone === "light" ? "text-[#f5efe3]" : "text-foreground",
          )}
        >
          {APP_NAME}
        </span>
      )}
    </span>
  );
}
