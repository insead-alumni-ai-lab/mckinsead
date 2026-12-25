// Legal pages content (sprint 23), FR/EN. Company details completed
// by Lu on 24 December 2026, re-confirmed 25 December 2026
// (Hotep Conseil, SARL unipersonnelle). Have the texts reviewed
// before commercial launch. Wording matches the actual product:
// free trial of 3 engagements, Founder €49/month, cloud AI or BYOK,
// Stripe billing, Resend email, Tavily web research on request.

export type LegalDoc = "terms" | "privacy" | "legal";

export interface LegalSection {
  heading: string;
  body: string[];
}

export interface LegalPageContent {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

const COMPANY_FR =
  "Hotep Conseil, SARL unipersonnelle (EURL) au capital de 3 000 euros, SIRET 85061083300020, siège : 66 avenue des Champs-Élysées, 75008 Paris, France. TVA intracommunautaire : FR64850610833";
const COMPANY_EN =
  "Hotep Conseil, single-member SARL (EURL) with share capital of €3,000, SIRET 85061083300020, registered office: 66 avenue des Champs-Élysées, 75008 Paris, France. EU VAT: FR64850610833";

export const LEGAL_CONTENT: Record<
  "fr" | "en",
  Record<LegalDoc, LegalPageContent>
> = {
  fr: {
    terms: {
      title: "Conditions générales d'utilisation et de vente",
      updated: "Dernière mise à jour : 25 décembre 2026",
      intro:
        "Les présentes conditions régissent l'utilisation de mckinsead, un outil d'aide à la décision stratégique assisté par intelligence artificielle, édité par " +
        COMPANY_FR +
        " (« nous »). En créant un compte, vous les acceptez.",
      sections: [
        {
          heading: "1. Le service",
          body: [
            "mckinsead vous aide à clarifier un problème de décision, à l'analyser avec des cadres de stratégie, à produire une recommandation, un mémo, une présentation et un plan d'action. Les contenus sont générés ou assistés par des modèles d'IA : ils constituent une aide à la décision, pas un conseil professionnel, juridique, financier ou d'investissement. Vous restez seul responsable de vos décisions.",
            "Les résultats de l'IA peuvent contenir des erreurs. Les chiffres sans source sont étiquetés comme estimations dans l'application ; vérifiez toute information importante avant d'agir.",
          ],
        },
        {
          heading: "2. Offres et prix",
          body: [
            "Essai gratuit : 3 engagements au total, IA cloud incluse, sans carte bancaire.",
            "Offre Fondateur : 49 € par mois, engagements effectivement illimités, IA cloud incluse. Prix TTC sauf mention contraire ; la TVA applicable est celle en vigueur au jour de la facturation.",
            "Vous pouvez aussi utiliser votre propre clé API (Anthropic ou OpenAI) : les coûts de ces fournisseurs sont alors à votre charge, selon leurs tarifs.",
          ],
        },
        {
          heading: "3. Paiement, renouvellement, résiliation",
          body: [
            "Le paiement est traité par Stripe. L'abonnement se renouvelle automatiquement chaque mois jusqu'à résiliation. Vous pouvez résilier à tout moment depuis Réglages → Gérer l'abonnement (portail Stripe) ; la résiliation prend effet à la fin de la période déjà payée, sans remboursement au prorata, sauf disposition légale contraire.",
            "En cas d'échec de paiement, l'accès à l'offre payante peut être suspendu jusqu'à régularisation.",
            "Droit de rétractation : si vous êtes un consommateur, vous disposez en principe de 14 jours. En commençant à utiliser le service immédiatement après l'achat, vous demandez l'exécution immédiate et reconnaissez perdre ce droit pour la période commencée, dans les limites de la loi. Contactez-nous à info@mckinsead.com pour toute demande de remboursement : nous l'examinerons de bonne foi.",
          ],
        },
        {
          heading: "4. Vos contenus et vos clés",
          body: [
            "Vos engagements, documents et données vous appartiennent. Vous nous accordez le droit de les traiter uniquement pour fournir le service (y compris leur envoi au fournisseur d'IA choisi pour générer les analyses).",
            "Si vous fournissez votre propre clé API, elle est stockée chiffrée au repos (AES-256-GCM) sur nos serveurs, n'est jamais réaffichée, et vous pouvez la supprimer à tout moment dans les Réglages.",
            "Vous vous engagez à ne pas utiliser le service à des fins illicites, à ne pas tenter d'en contourner les limites, et à ne partager un engagement qu'avec des personnes autorisées à voir son contenu.",
          ],
        },
        {
          heading: "5. Disponibilité et responsabilité",
          body: [
            "Le service est fourni « en l'état », sans garantie de disponibilité continue ni d'exactitude des contenus générés. Dans les limites de la loi, notre responsabilité est plafonnée aux sommes payées au cours des 12 derniers mois.",
            "Nous pouvons faire évoluer le service et les présentes conditions ; toute modification substantielle vous sera signalée dans l'application ou par email.",
          ],
        },
        {
          heading: "6. Droit applicable",
          body: [
            "Les présentes conditions sont régies par le droit français. À défaut de résolution amiable (écrivez-nous à info@mckinsead.com), les tribunaux compétents seront ceux du ressort du siège de l'éditeur, sous réserve des règles protectrices du consommateur.",
          ],
        },
      ],
    },
    privacy: {
      title: "Politique de confidentialité",
      updated: "Dernière mise à jour : 25 décembre 2026",
      intro:
        "Responsable du traitement : " +
        COMPANY_FR +
        ". Contact : info@mckinsead.com. Cette politique décrit les données que mckinsead traite, pourquoi, et vos droits (RGPD).",
      sections: [
        {
          heading: "Données traitées",
          body: [
            "Compte : nom, email, mot de passe (haché par notre système d'authentification).",
            "Contenus que vous créez : engagements, réponses d'interview, documents et sources que vous joignez, messages, mémos, plans. Ces contenus sont envoyés au fournisseur d'IA utilisé (le nôtre en mode cloud, ou Anthropic/OpenAI avec votre clé en mode BYOK) uniquement pour générer vos analyses.",
            "Recherche web : si vous l'activez, vos requêtes sont envoyées à Tavily et les résultats sont attachés à votre engagement comme sources.",
            "Facturation : traitée par Stripe ; nous ne stockons pas vos numéros de carte. Nous conservons l'identifiant client Stripe et le statut de l'abonnement.",
            "Emails : invitations et rappels envoyés via Resend depuis info@mckinsead.com ; vous pouvez désactiver les rappels dans Réglages → Notifications.",
            "Mesure d'usage : événements de parcours anonymisés dans notre propre base (inscription, engagement créé, deck exporté…), sans contenu d'engagement et sans traceur tiers publicitaire.",
          ],
        },
        {
          heading: "Finalités et bases légales",
          body: [
            "Fournir le service (exécution du contrat), facturer (contrat et obligations comptables), sécuriser et améliorer le produit (intérêt légitime), vous envoyer les emails que vous déclenchez ou acceptez (contrat / consentement révocable pour les rappels).",
          ],
        },
        {
          heading: "Sous-traitants",
          body: [
            "Convex (base de données et backend), Vercel (hébergement web), Stripe (paiement), Resend (email), Tavily (recherche web, sur demande), Anthropic et/ou OpenAI (génération IA). Certains peuvent traiter des données hors UE avec les garanties prévues par le RGPD (clauses contractuelles types).",
          ],
        },
        {
          heading: "Conservation",
          body: [
            "Vos données sont conservées tant que votre compte existe. La suppression du compte (Réglages → Supprimer le compte) efface vos engagements, sources, clés API, préférences et données de compte, et annule tout abonnement Stripe en cours. Les factures sont conservées selon les obligations légales comptables.",
          ],
        },
        {
          heading: "Vos droits",
          body: [
            "Accès, rectification, effacement, portabilité, opposition et limitation : écrivez à info@mckinsead.com. Vous pouvez exporter vos données à tout moment depuis Réglages → Exporter mes données (JSON ; les clés API, qui sont des secrets, n'y figurent jamais). Vous pouvez aussi saisir la CNIL.",
          ],
        },
      ],
    },
    legal: {
      title: "Mentions légales",
      updated: "Dernière mise à jour : 25 décembre 2026",
      intro: "Informations légales du site mckinsead.com.",
      sections: [
        {
          heading: "Éditeur",
          body: [
            COMPANY_FR + ".",
            "Directeur de la publication : Yawo Kpotufe. Contact : info@mckinsead.com.",
          ],
        },
        {
          heading: "Hébergement",
          body: [
            "Hébergement web : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (vercel.com).",
            "Backend et base de données : Convex, Inc., 444 DeHaro Street, Suite 218, San Francisco, CA 94107, États-Unis (convex.dev).",
          ],
        },
        {
          heading: "Propriété intellectuelle",
          body: [
            "Le site, la marque mckinsead et l'application sont protégés. Vos contenus restent votre propriété. Les contenus générés pour vos engagements peuvent être utilisés librement dans votre activité.",
          ],
        },
      ],
    },
  },
  en: {
    terms: {
      title: "Terms of Use and Sale",
      updated: "Last updated: 25 December 2026",
      intro:
        "These terms govern your use of mckinsead, an AI-assisted strategic decision tool, published by " +
        COMPANY_EN +
        " (“we”). By creating an account you accept them.",
      sections: [
        {
          heading: "1. The service",
          body: [
            "mckinsead helps you clarify a decision problem, analyse it with strategy frameworks, and produce a recommendation, memo, deck and action plan. Content is AI-generated or AI-assisted: it is decision support, not professional, legal, financial or investment advice. You remain solely responsible for your decisions.",
            "AI output can be wrong. Figures without a source are labelled as estimates in the app; verify anything important before acting.",
          ],
        },
        {
          heading: "2. Plans and pricing",
          body: [
            "Free trial: 3 engagements in total, cloud AI included, no card required.",
            "Founder plan: €49 per month, effectively unlimited engagements, cloud AI included. Prices include VAT unless stated otherwise; applicable VAT is that in force on the billing date.",
            "You may instead use your own API key (Anthropic or OpenAI): those providers' charges are then yours, at their prices.",
          ],
        },
        {
          heading: "3. Payment, renewal, cancellation",
          body: [
            "Payments are processed by Stripe. The subscription renews automatically each month until cancelled. You can cancel anytime from Settings → Manage subscription (Stripe portal); cancellation takes effect at the end of the period already paid, with no pro-rata refund except where the law requires one.",
            "If a payment fails, paid-plan access may be suspended until it is settled.",
            "Withdrawal right: consumers generally have 14 days. By starting to use the service immediately after purchase, you request immediate performance and acknowledge losing that right for the period started, within the limits of the law. For any refund request, contact info@mckinsead.com and we will review it in good faith.",
          ],
        },
        {
          heading: "4. Your content and keys",
          body: [
            "Your engagements, documents and data belong to you. You grant us the right to process them solely to provide the service (including sending them to the chosen AI provider to generate analyses).",
            "If you provide your own API key, it is stored encrypted at rest (AES-256-GCM) on our servers, is never shown again, and can be removed anytime in Settings.",
            "You agree not to use the service unlawfully, not to circumvent its limits, and to share an engagement only with people authorised to see its content.",
          ],
        },
        {
          heading: "5. Availability and liability",
          body: [
            "The service is provided “as is”, without guarantee of continuous availability or accuracy of generated content. To the extent permitted by law, our liability is capped at the amounts paid in the previous 12 months.",
            "We may evolve the service and these terms; material changes will be flagged in the app or by email.",
          ],
        },
        {
          heading: "6. Governing law",
          body: [
            "These terms are governed by French law. Failing an amicable resolution (write to info@mckinsead.com), the courts of the publisher's registered office will have jurisdiction, subject to consumer-protection rules.",
          ],
        },
      ],
    },
    privacy: {
      title: "Privacy Policy",
      updated: "Last updated: 25 December 2026",
      intro:
        "Data controller: " +
        COMPANY_EN +
        ". Contact: info@mckinsead.com. This policy describes what mckinsead processes, why, and your rights (GDPR).",
      sections: [
        {
          heading: "Data we process",
          body: [
            "Account: name, email, password (hashed by our authentication system).",
            "Content you create: engagements, interview answers, documents and sources you attach, messages, memos, plans. This content is sent to the AI provider in use (ours in cloud mode, or Anthropic/OpenAI with your key in BYOK mode) solely to generate your analyses.",
            "Web research: if you enable it, your queries go to Tavily and results are attached to your engagement as sources.",
            "Billing: handled by Stripe; we never store card numbers. We keep your Stripe customer ID and subscription status.",
            "Email: invites and reminders sent via Resend from info@mckinsead.com; reminders can be turned off in Settings → Notifications.",
            "Usage measurement: funnel events in our own database (signup, engagement created, deck exported…), with no engagement content and no third-party advertising trackers.",
          ],
        },
        {
          heading: "Purposes and legal bases",
          body: [
            "Providing the service (contract), billing (contract and accounting obligations), securing and improving the product (legitimate interest), sending emails you trigger or accept (contract / revocable consent for reminders).",
          ],
        },
        {
          heading: "Processors",
          body: [
            "Convex (database and backend), Vercel (web hosting), Stripe (payments), Resend (email), Tavily (web research, on request), Anthropic and/or OpenAI (AI generation). Some may process data outside the EU with GDPR safeguards (standard contractual clauses).",
          ],
        },
        {
          heading: "Retention",
          body: [
            "Your data is kept while your account exists. Deleting your account (Settings → Delete account) erases your engagements, sources, API keys, preferences and account data, and cancels any live Stripe subscription. Invoices are kept as required by accounting law.",
          ],
        },
        {
          heading: "Your rights",
          body: [
            "Access, rectification, erasure, portability, objection and restriction: write to info@mckinsead.com. You can export your data anytime from Settings → Export my data (JSON; API keys, being secrets, are never included). You may also complain to the CNIL (French data-protection authority).",
          ],
        },
      ],
    },
    legal: {
      title: "Legal Notice",
      updated: "Last updated: 25 December 2026",
      intro: "Legal information for mckinsead.com.",
      sections: [
        {
          heading: "Publisher",
          body: [
            COMPANY_EN + ".",
            "Publication director: Yawo Kpotufe. Contact: info@mckinsead.com.",
          ],
        },
        {
          heading: "Hosting",
          body: [
            "Web hosting: Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, United States (vercel.com).",
            "Backend and database: Convex, Inc., 444 DeHaro Street, Suite 218, San Francisco, CA 94107, United States (convex.dev).",
          ],
        },
        {
          heading: "Intellectual property",
          body: [
            "The site, the mckinsead brand and the application are protected. Your content remains yours. Content generated for your engagements may be used freely in your business.",
          ],
        },
      ],
    },
  },
};
