/**
 * Decision templates (sprint 21) — pure logic.
 *
 * Templates by decision type for founders/executives: each one gives
 * guided starter questions (feeding the sprint 11 interview and the
 * sprint 10 Situation / Complications / Key Questions reformulation),
 * recommended frameworks (pre-selected in autopilot), a typical
 * evidence checklist, and a labelled example clear problem.
 *
 * A template is guidance only: it never supplies facts about the
 * user's company. The example is explicitly an example, and starter
 * questions the user cannot answer become unknowns, not inventions.
 *
 * Pure (no Convex/LLM imports) so it is unit-testable and shared by
 * server actions and the client. Titles/descriptions live in the
 * dashboard i18n namespace; the rest is bilingual here, like the
 * memo/review/plan labels.
 */
import type { ProblemLanguage } from "./problem";

export const FRAMEWORK_IDS = [
  "swot",
  "pestel",
  "porter5",
  "bcg",
  "ansoff",
  "sipoc",
  "value_chain",
  "root_cause",
] as const;
export type FrameworkId = (typeof FRAMEWORK_IDS)[number];

export interface DecisionTemplate {
  id: string;
  /** i18n keys in the dashboard namespace. */
  titleKey: string;
  descKey: string;
  questionKey: string;
  /** Recommended frameworks, pre-selected in autopilot. */
  frameworks: FrameworkId[];
  starterQuestions: Record<ProblemLanguage, string[]>;
  evidenceChecklist: Record<ProblemLanguage, string[]>;
  /** Labelled example clear problem — never user facts. */
  exampleProblem: Record<ProblemLanguage, string>;
}

export const DECISION_TEMPLATES: DecisionTemplate[] = [
  {
    id: "market-entry",
    titleKey: "dashboard.template.marketEntry.title",
    descKey: "dashboard.template.marketEntry.desc",
    questionKey: "dashboard.template.marketEntry.question",
    frameworks: ["pestel", "porter5", "swot", "ansoff"],
    starterQuestions: {
      en: [
        "Which market exactly, and why now?",
        "Who would buy first, and what do they use today?",
        "What would entry cost in year one, roughly?",
        "What could make you walk away?",
      ],
      fr: [
        "Quel marché exactement, et pourquoi maintenant ?",
        "Qui achèterait en premier, et qu'utilisent-ils aujourd'hui ?",
        "Combien coûterait l'entrée la première année, à peu près ?",
        "Qu'est-ce qui te ferait renoncer ?",
      ],
    },
    evidenceChecklist: {
      en: [
        "Market size and growth (source, date)",
        "Main competitors and their prices",
        "Regulation or licences needed",
        "Cost of acquiring a first customer there",
      ],
      fr: [
        "Taille et croissance du marché (source, date)",
        "Principaux concurrents et leurs prix",
        "Réglementation ou licences nécessaires",
        "Coût d'acquisition d'un premier client sur place",
      ],
    },
    exampleProblem: {
      en: "Example: should we enter Germany next year with our current product, given two strong local competitors and a €150k entry budget?",
      fr: "Exemple : devons-nous entrer en Allemagne l'an prochain avec notre produit actuel, face à deux concurrents locaux forts et avec 150 k€ de budget d'entrée ?",
    },
  },
  {
    id: "pricing",
    titleKey: "dashboard.template.pricing.title",
    descKey: "dashboard.template.pricing.desc",
    questionKey: "dashboard.template.pricing.question",
    frameworks: ["porter5", "swot", "bcg"],
    starterQuestions: {
      en: [
        "What do you charge today, and who pays it happily?",
        "Where do you lose deals on price — or win too easily?",
        "What does one customer cost you to serve?",
        "What would a 10–20% change do to revenue if volume held?",
      ],
      fr: [
        "Combien factures-tu aujourd'hui, et qui paie sans broncher ?",
        "Où perds-tu des ventes sur le prix — ou gagnes-tu trop facilement ?",
        "Combien te coûte un client à servir ?",
        "Que ferait +10 à 20 % au revenu si le volume tenait ?",
      ],
    },
    evidenceChecklist: {
      en: [
        "Current prices, discounts actually given, churn by segment",
        "Competitor prices for a comparable offer",
        "Win/loss reasons mentioning price",
        "Gross margin per customer or segment",
      ],
      fr: [
        "Prix actuels, remises réellement accordées, churn par segment",
        "Prix des concurrents pour une offre comparable",
        "Raisons de gains/pertes mentionnant le prix",
        "Marge brute par client ou segment",
      ],
    },
    exampleProblem: {
      en: "Example: should we raise our core plan from €49 to €59, when churn is low but new signups say we are already expensive?",
      fr: "Exemple : devons-nous passer notre offre principale de 49 € à 59 €, alors que le churn est faible mais que les nouveaux inscrits nous trouvent déjà chers ?",
    },
  },
  {
    id: "pivot",
    titleKey: "dashboard.template.pivot.title",
    descKey: "dashboard.template.pivot.desc",
    questionKey: "dashboard.template.pivot.question",
    frameworks: ["swot", "ansoff", "root_cause", "bcg"],
    starterQuestions: {
      en: [
        "What is not working, in numbers?",
        "What do your happiest customers actually use you for?",
        "What would you keep, and what would you drop?",
        "How much runway do you have to test the new direction?",
      ],
      fr: [
        "Qu'est-ce qui ne marche pas, en chiffres ?",
        "Pour quoi tes clients les plus satisfaits t'utilisent-ils vraiment ?",
        "Que garderais-tu, et qu'abandonnerais-tu ?",
        "Combien de runway as-tu pour tester la nouvelle direction ?",
      ],
    },
    evidenceChecklist: {
      en: [
        "Usage and retention by customer segment",
        "Revenue and margin by product or segment",
        "Customer interviews: job they hire you for",
        "Cash runway under current burn",
      ],
      fr: [
        "Usage et rétention par segment client",
        "Revenu et marge par produit ou segment",
        "Entretiens clients : pour quel besoin ils t'embauchent",
        "Runway de trésorerie au rythme actuel",
      ],
    },
    exampleProblem: {
      en: "Example: should we pivot from selling to freelancers to selling to small agencies, when agencies retain twice as well but are 10% of users?",
      fr: "Exemple : devons-nous pivoter des freelances vers les petites agences, alors que les agences retiennent deux fois mieux mais ne font que 10 % des utilisateurs ?",
    },
  },
  {
    id: "fundraising",
    titleKey: "dashboard.template.fundraising.title",
    descKey: "dashboard.template.fundraising.desc",
    questionKey: "dashboard.template.fundraising.question",
    frameworks: ["swot", "pestel", "bcg"],
    starterQuestions: {
      en: [
        "How much do you want to raise, and what does it buy?",
        "What milestones will that money prove, by when?",
        "What is your traction today, in hard numbers?",
        "What happens if you raise half — or nothing?",
      ],
      fr: [
        "Combien veux-tu lever, et qu'est-ce que ça achète ?",
        "Quels jalons cet argent doit-il prouver, pour quand ?",
        "Quelle est ta traction aujourd'hui, en chiffres durs ?",
        "Que se passe-t-il si tu lèves la moitié — ou rien ?",
      ],
    },
    evidenceChecklist: {
      en: [
        "Revenue, growth, retention, unit economics",
        "Use of funds by milestone",
        "Comparable rounds in your market (source, date)",
        "Cap table and runway without the round",
      ],
      fr: [
        "Revenu, croissance, rétention, économie unitaire",
        "Utilisation des fonds par jalon",
        "Levées comparables sur ton marché (source, date)",
        "Cap table et runway sans la levée",
      ],
    },
    exampleProblem: {
      en: "Example: should we raise €800k now to reach €50k MRR in 18 months, or grow slower and raise later at a better valuation?",
      fr: "Exemple : devons-nous lever 800 k€ maintenant pour atteindre 50 k€ de MRR en 18 mois, ou croître plus lentement et lever plus tard à une meilleure valorisation ?",
    },
  },
  {
    id: "key-hire",
    titleKey: "dashboard.template.keyHire.title",
    descKey: "dashboard.template.keyHire.desc",
    questionKey: "dashboard.template.keyHire.question",
    frameworks: ["value_chain", "root_cause", "swot"],
    starterQuestions: {
      en: [
        "What breaks today because this role is missing?",
        "What must this person deliver in the first 6 months?",
        "Hire senior, hire junior and grow, or use a contractor?",
        "What can you pay, fully loaded, without endangering cash?",
      ],
      fr: [
        "Qu'est-ce qui casse aujourd'hui faute de ce poste ?",
        "Que doit livrer cette personne dans les 6 premiers mois ?",
        "Senior, junior à faire grandir, ou prestataire ?",
        "Combien peux-tu payer, chargé, sans mettre la trésorerie en danger ?",
      ],
    },
    evidenceChecklist: {
      en: [
        "Current workload and bottlenecks by person",
        "Market salary range for the role (source)",
        "Cost of not hiring: delays, lost deals, founder time",
        "Cash impact over 12 months",
      ],
      fr: [
        "Charge actuelle et goulots d'étranglement par personne",
        "Fourchette de salaire du marché pour le poste (source)",
        "Coût de ne pas recruter : retards, ventes perdues, temps fondateur",
        "Impact trésorerie sur 12 mois",
      ],
    },
    exampleProblem: {
      en: "Example: should we hire a senior salesperson now at €90k loaded, when the founder still closes most deals and cash covers 14 months?",
      fr: "Exemple : devons-nous recruter un commercial senior maintenant à 90 k€ chargé, alors que le fondateur conclut encore la plupart des ventes et que la trésorerie couvre 14 mois ?",
    },
  },
  {
    id: "competitor-response",
    titleKey: "dashboard.template.competitive.title",
    descKey: "dashboard.template.competitive.desc",
    questionKey: "dashboard.template.competitive.question",
    frameworks: ["porter5", "swot", "pestel", "ansoff"],
    starterQuestions: {
      en: [
        "What exactly did the competitor do, and when?",
        "Which of your customers are actually at risk?",
        "Where are you genuinely better — proof, not hope?",
        "Respond fast and cheap, or ignore and differentiate?",
      ],
      fr: [
        "Qu'a fait exactement le concurrent, et quand ?",
        "Quels clients à toi sont réellement à risque ?",
        "Où es-tu vraiment meilleur — preuve, pas espoir ?",
        "Répondre vite et pas cher, ou ignorer et se différencier ?",
      ],
    },
    evidenceChecklist: {
      en: [
        "Competitor offer, price and launch date (source)",
        "Churn or lost deals since the move",
        "Customer feedback mentioning the competitor",
        "Your cost to match the feature or price",
      ],
      fr: [
        "Offre, prix et date de lancement du concurrent (source)",
        "Churn ou ventes perdues depuis leur mouvement",
        "Retours clients mentionnant le concurrent",
        "Ton coût pour égaler la fonction ou le prix",
      ],
    },
    exampleProblem: {
      en: "Example: our main competitor just cut prices 30% — do we match, bundle more value, or move upmarket?",
      fr: "Exemple : notre principal concurrent vient de baisser ses prix de 30 % — on s'aligne, on ajoute de la valeur, ou on monte en gamme ?",
    },
  },
  {
    id: "cost-margin",
    titleKey: "dashboard.template.costMargin.title",
    descKey: "dashboard.template.costMargin.desc",
    questionKey: "dashboard.template.costMargin.question",
    frameworks: ["value_chain", "root_cause", "sipoc", "bcg"],
    starterQuestions: {
      en: [
        "Where did margin go, line by line?",
        "Which costs grew faster than revenue, and why?",
        "What can you cut without hurting customers?",
        "What margin do you need, by when, to be safe?",
      ],
      fr: [
        "Où est passée la marge, ligne par ligne ?",
        "Quels coûts ont cru plus vite que le revenu, et pourquoi ?",
        "Que peux-tu couper sans nuire aux clients ?",
        "Quelle marge te faut-il, pour quand, pour être en sécurité ?",
      ],
    },
    evidenceChecklist: {
      en: [
        "P&L by line, last 4–8 quarters",
        "Margin by product, customer or segment",
        "Supplier contracts and renewal dates",
        "Headcount and cost per function",
      ],
      fr: [
        "Compte de résultat par ligne, 4 à 8 derniers trimestres",
        "Marge par produit, client ou segment",
        "Contrats fournisseurs et dates de renouvellement",
        "Effectifs et coût par fonction",
      ],
    },
    exampleProblem: {
      en: "Example: gross margin fell from 72% to 61% in a year — which costs do we cut, renegotiate or pass to prices to get back above 68%?",
      fr: "Exemple : la marge brute est passée de 72 % à 61 % en un an — quels coûts couper, renégocier ou répercuter sur les prix pour repasser au-dessus de 68 % ?",
    },
  },
  {
    id: "product-launch",
    titleKey: "dashboard.template.productLaunch.title",
    descKey: "dashboard.template.productLaunch.desc",
    questionKey: "dashboard.template.productLaunch.question",
    frameworks: ["ansoff", "swot", "porter5", "pestel"],
    starterQuestions: {
      en: [
        "Who is this for first, and what pain does it remove?",
        "What is the smallest version worth charging for?",
        "How will the first 100 customers find it?",
        "What result in 90 days means continue — or kill?",
      ],
      fr: [
        "Pour qui d'abord, et quelle douleur ça enlève ?",
        "Quelle est la plus petite version qui mérite d'être payée ?",
        "Comment les 100 premiers clients la trouveront-ils ?",
        "Quel résultat à 90 jours veut dire continuer — ou arrêter ?",
      ],
    },
    evidenceChecklist: {
      en: [
        "Customer interviews or waitlist signups",
        "Competitor products and prices",
        "Build cost and time to first version",
        "Acquisition channels with rough cost per customer",
      ],
      fr: [
        "Entretiens clients ou inscriptions en liste d'attente",
        "Produits et prix des concurrents",
        "Coût et délai de la première version",
        "Canaux d'acquisition avec coût par client approximatif",
      ],
    },
    exampleProblem: {
      en: "Example: should we launch the reporting add-on at €19/month in Q2, when 40 customers asked for it but support is already saturated?",
      fr: "Exemple : devons-nous lancer le module reporting à 19 €/mois au T2, alors que 40 clients l'ont demandé mais que le support est déjà saturé ?",
    },
  },
];

export function getDecisionTemplate(
  id: string | undefined | null,
): DecisionTemplate | undefined {
  if (!id) return undefined;
  return DECISION_TEMPLATES.find(tpl => tpl.id === id);
}

export function isDecisionTemplateId(id: unknown): id is string {
  return (
    typeof id === "string" && DECISION_TEMPLATES.some(tpl => tpl.id === id)
  );
}

/** Recommended frameworks for a template, all 8 when none/unknown. */
export function recommendedFrameworks(
  id: string | undefined | null,
): FrameworkId[] {
  const tpl = getDecisionTemplate(id);
  return tpl ? [...tpl.frameworks] : [...FRAMEWORK_IDS];
}

/**
 * Prompt block injected into interview/reformulation. Guidance only:
 * starter questions are topics to cover if missing, the evidence
 * checklist names likely unknowns, and the example must never be
 * treated as facts about the user's company.
 */
export function templatePromptBlock(
  id: string | undefined | null,
  language: ProblemLanguage,
): string {
  const tpl = getDecisionTemplate(id);
  if (!tpl) return "";
  const fr = language === "fr";
  const lines = [
    fr
      ? `Type de décision choisi par l'utilisateur : ${tpl.id}. Questions de départ typiques (à couvrir seulement si l'utilisateur n'y a pas déjà répondu) :`
      : `Decision type chosen by the user: ${tpl.id}. Typical starter questions (cover only if the user has not already answered them):`,
    ...tpl.starterQuestions[language].map(q => `- ${q}`),
    fr
      ? "Preuves typiquement utiles (si absentes, ce sont des inconnues à nommer, jamais à inventer) :"
      : "Evidence typically useful (if missing, name it as an unknown, never invent it):",
    ...tpl.evidenceChecklist[language].map(e => `- ${e}`),
    fr
      ? `Exemple de problème clair pour ce type de décision — EXEMPLE UNIQUEMENT, ce ne sont pas des faits sur l'entreprise de l'utilisateur : ${tpl.exampleProblem[language]}`
      : `Example clear problem for this decision type — EXAMPLE ONLY, not facts about the user's company: ${tpl.exampleProblem[language]}`,
  ];
  return lines.join("\n");
}
