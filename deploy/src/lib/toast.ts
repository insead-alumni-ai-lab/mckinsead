/**
 * Toasts (sprint 19) — one entry point for user-visible feedback.
 * Sonner was installed and the <Toaster/> mounted, but nothing
 * ever called it: successes were silent and errors went to
 * console.error. Callers pass already-translated strings (FR/EN
 * via useLanguage), so this stays language-agnostic.
 */
import { toast } from "sonner";

export const notify = {
  success: (message: string) => toast.success(message),
  error: (message: string) => toast.error(message),
  info: (message: string) => toast(message),
};
