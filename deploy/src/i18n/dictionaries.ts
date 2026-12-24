import { common } from "./locales/common";
import { dashboard } from "./locales/dashboard";
import { engagement } from "./locales/engagement";
import { panels } from "./locales/panels";
import { publicNs } from "./locales/public";
import { settingsAdmin } from "./locales/settingsAdmin";

export const en = {
  ...common.en,
  ...publicNs.en,
  ...dashboard.en,
  ...engagement.en,
  ...panels.en,
  ...settingsAdmin.en,
} as const;

export const fr = {
  ...common.fr,
  ...publicNs.fr,
  ...dashboard.fr,
  ...engagement.fr,
  ...panels.fr,
  ...settingsAdmin.fr,
} as const;

export type TranslationKey = keyof typeof en;
export type Language = "en" | "fr";

export const dictionaries: Record<Language, Partial<Record<TranslationKey, string>>> = {
  en,
  fr,
};
