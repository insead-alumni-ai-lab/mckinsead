export const panels = {
  en: {
    // Sources panel
    "panels.sourcesAttached": "({count} attached)",
    "panels.figuresEstimates": "figures will be labelled estimates",
    "panels.sourcesIntro":
      "Attach reports, exports or notes and generation will cite them as [S1], [S2], … Anything without a source is labelled an estimate or a data gap — never presented as fact. Text files (.txt, .md, .csv, .json) and PDFs up to 2 MB; scanned PDFs without text need paste.",
    "panels.web": "web",
    "panels.chars": "{count} chars",
    "panels.truncated": " (truncated)",
    "panels.removeSourceTitle": "Remove {name}",
    "panels.removeSourceLabel": "Remove source {name}",
    "panels.removeSourceFailed": "Could not remove source.",
    "panels.uploadTextFiles": "Upload text files",
    "panels.rerunHint":
      "Re-run generation after adding sources to get citations.",
    "panels.pasteNamePlaceholder":
      "Name for pasted source (e.g. Q3 board pack)",
    "panels.pasteTextPlaceholder": "Paste source text here…",
    "panels.addPastedSource": "Add pasted source",
    "panels.pastedNotes": "Pasted notes",
    "panels.webResearch": "Web research ({provider})",
    "panels.researchQueryPlaceholder":
      "Optional query — defaults to your strategic question",
    "panels.researchWeb": "Research the web",
    "panels.researchHint":
      "Results attach as citable sources above. Only runs when you click — no automatic searches.",
    "panels.fileTooLarge": "{name} is too large (max {max} MB of text).",
    "panels.fileNoText": "{name} contains no text.",
    "panels.uploadFailed": "Upload failed.",
    "panels.webResearchFailed": "Web research failed.",
    "panels.addSourceFailed": "Could not add source.",
    "panels.sourcesCited": "Sources cited",
    "panels.sourceFallback": "Source",
    "panels.estimatesNoSource": "Estimates — no source attached",
    "panels.estimateBadge": "estimate",

    // Shared panel chrome (memo / partner review / action plan).
    // Document section labels stay in convex/*_LABELS and follow the
    // engagement content language; only the chrome around them is here.
    "panels.saveChanges": "Save changes",
    "panels.savedCheck": "Saved ✓",
    "panels.copiedCheck": "Copied ✓",

    // Decision memo chrome
    "panels.memoTitle": "One-page decision memo",
    "panels.memoIntro":
      "A one-page memo to send to a co-founder or board: clear problem, recommendation first, cited evidence, labelled estimates, risks, and the decision needed.",
    "panels.memoGenerate": "Generate memo",
    "panels.memoGenerating": "Writing the memo…",
    "panels.memoNeedWork":
      "Complete a synthesis, analysis or slides first — the memo is built from that work.",
    "panels.memoEditHint":
      "Edit freely before exporting — one line per item for lists.",
    "panels.memoCopy": "Copy (markdown / email)",
    "panels.memoFailed": "Memo generation failed.",

    // Partner review chrome
    "panels.reviewTitle": "Partner review / red team",
    "panels.reviewIntro":
      "Before the final deck and memo, a sceptical partner attacks the recommendation: fragile assumptions, blind spots, tough board questions, and concrete fixes.",
    "panels.reviewGenerate": "Run partner review",
    "panels.reviewRegenerate": "Re-run review",
    "panels.reviewGenerating": "The partner is reading and pushing back…",
    "panels.reviewNeedWork":
      "Complete the synthesis or slides first — the review judges an existing recommendation.",
    "panels.reviewStale":
      "The upstream work changed since this review — re-run it before deciding.",
    "panels.reviewEditHint":
      "Edit freely — one line per item for lists. Apply each fix in the synthesis, slides or memo, or dismiss it with a reason.",
    "panels.reviewFailed": "Partner review failed.",

    // Action plan chrome
    "panels.planTitle": "90-day action plan + KPI tracking",
    "panels.planIntro":
      "A recommendation is only worth its execution: prioritised initiatives, 30/60/90-day milestones, one KPI per initiative and a weekly check-in.",
    "panels.planGenerate": "Generate the 90-day plan",
    "panels.planRegenerate": "Regenerate plan",
    "panels.planGenerating": "Building the execution plan…",
    "panels.planNeedWork":
      "Complete the synthesis, slides or memo first — the plan executes an existing recommendation.",
    "panels.planStale":
      "The recommendation changed since this plan — regenerate it before steering on it.",
    "panels.planEditHint":
      "Edit freely: assign an owner, fill in real baselines and targets (___ = to complete), tick milestones and check the KPI every week.",
    "panels.planCopyMarkdown": "Copy as markdown",
    "panels.planFailed": "Action plan generation failed.",
    "panels.planProgress":
      "{done}/{total} progress · {initiativesDone}/{initiativesTotal}",

    // Steering committee chrome (sprint 20)
    "panels.committeeTitle": "Weekly steering committee",
    "panels.committeeIntro":
      "The weekly ritual that makes the 90-day plan real: a pre-read built from your KPI check-ins, an agenda, a decision log, and a history of every committee.",
    "panels.committeeNeedPlan":
      "Generate the 90-day action plan first — the committee steers its execution.",
    "panels.committeeNext": "Next committee",
    "panels.committeeOverdue": "Overdue — hold it or reschedule",
    "panels.committeeNone": "Not scheduled yet",
    "panels.committeeSummary": "Generate AI summary",
    "panels.committeeSummaryRegenerate": "Regenerate summary",
    "panels.committeeSummaryGenerating": "Writing the summary…",
    "panels.committeeSummaryFailed": "Summary generation failed.",
    "panels.committeePreRead": "Pre-read (from your data, no invented figures)",
    "panels.committeeAgenda": "Agenda (one line per item)",
    "panels.committeeDecisions": "Decision log",
    "panels.committeeDecisionPlaceholder": "Decision to take…",
    "panels.committeeAddDecision": "Add decision",
    "panels.committeeNoDecisions": "No decision logged yet.",
    "panels.committeeRecord": "Record committee held",
    "panels.committeeRecorded": "Committee recorded — next one in a week",
    "panels.committeeHistory": "Committee history",
    "panels.committeeNoHistory": "No committee held yet.",
    "panels.committeeCopy": "Copy pack (markdown / email)",
    "panels.committeeOpenDecisions": "{count} open decision(s)",

    // Export panel
    "panels.exportSections": "Export sections",
    "panels.navPartnerReview": "1 · Partner review",
    "panels.navDecisionMemo": "2 · Decision memo",
    "panels.navActionPlan": "3 · 90-day plan",
    "panels.navCommittee": "4 · Steering committee",
    "panels.navExportFiles": "5 · Export files",
    "panels.exportTitle": "Export",
    "panels.exportDesc":
      "Download the deck and report — PowerPoint, PDF, or lightweight Marp/Mermaid slides",
    "panels.reportContents": "Report Contents",
    "panels.problemFraming": "Problem framing (SCQA)",
    "panels.answerFirst": "Answer first (pyramid synthesis)",
    "panels.communicationSlides": "Communication Slides",
    "panels.boardCheck": "Board-readiness check",
    "panels.boardNoIssues":
      "No issues found — action titles, so-whats and sources look good.",
    "panels.boardSummary":
      "{errors} to fix · {warnings} warnings · {infos} tips. You can still export.",
    "panels.boardMore": "…and {count} more.",
    "panels.appendixVisual":
      "PowerPoint will include {count} appendix visual from your framework data (estimates labelled on-slide).",
    "panels.appendixVisuals":
      "PowerPoint will include {count} appendix visuals from your framework data (estimates labelled on-slide).",
    "panels.downloadPptx": "Download PowerPoint deck",
    "panels.fmtPdfReport": "PDF Report",
    "panels.fmtPdfReportDesc": "Print-ready strategy report",
    "panels.fmtHtmlReport": "HTML Report",
    "panels.fmtHtmlReportDesc": "Browser-based, shareable",
    "panels.fmtPptx": "PowerPoint (.pptx)",
    "panels.fmtPptxDesc": "Editable presentation deck",
    "panels.fmtMarp": "Marp Markdown (.md)",
    "panels.fmtMarpDesc": "Lightweight slides: Markdown + Mermaid + CSS",
    "panels.fmtSlidesHtml": "Slides HTML",
    "panels.fmtSlidesHtmlDesc": "Self-contained deck, diagrams rendered",
    "panels.fmtSlidesPdf": "Slides PDF",
    "panels.fmtSlidesPdfDesc": "Print stylesheet, one 16:9 slide per page",
    "panels.fmtJson": "Structured JSON",
    "panels.fmtJsonDesc": "Slide and framework data",
    "panels.theme": "Theme",
    "panels.themeCabinet": "Cabinet (petrol & brass)",
    "panels.themeMinimal": "Minimal",
    "panels.themeDark": "Dark",
    "panels.brandLabel": "Your brand on the deck",
    "panels.brandPlaceholder":
      "Company / logo text (defaults to engagement company)",
    "panels.accentColour": "Accent colour",
    "panels.saveBrand": "Save brand",
    "panels.brandHint":
      "Shown on the cover and footers, saved to your account. Text and colour only — logo image upload is not supported yet.",
    "panels.hidePreview": "Hide slide preview",
    "panels.showPreview": "Preview slides (Markdown + Mermaid + CSS)",
    "panels.generatingDots": "Generating...",
    "panels.exportAs": "Export as {format}",
    "panels.noFrameworkData":
      "No framework data generated yet. Go to the Diagnose stage and generate analyses first.",
    "panels.exportSlidesFirst":
      "Generate a communication slide deck before exporting slides.",
    "panels.exportPptxFirst":
      "Generate a communication slide deck before exporting to PowerPoint.",
    "panels.popupBlocked":
      "Pop-up blocked: downloaded the slide HTML instead — open it and print to PDF (one slide per page).",
    "panels.exportFailed": "The strategy export failed.",

    // Framework names (export contents + exported report)
    "panels.fwSwot": "SWOT Analysis",
    "panels.fwPestel": "PESTEL Analysis",
    "panels.fwPorter5": "Porter's Five Forces",
    "panels.fwBcg": "BCG Matrix",
    "panels.fwAnsoff": "Ansoff Matrix",
    "panels.fwSipoc": "SIPOC",
    "panels.fwValueChain": "Value Chain Analysis",
    "panels.fwRootCause": "Root Cause Analysis",

    // Exported report document strings
    "panels.swotStrengths": "Strengths",
    "panels.swotWeaknesses": "Weaknesses",
    "panels.swotOpportunities": "Opportunities",
    "panels.swotThreats": "Threats",
    "panels.pestelPolitical": "Political",
    "panels.pestelEconomic": "Economic",
    "panels.pestelSocial": "Social",
    "panels.pestelTechnological": "Technological",
    "panels.pestelEnvironmental": "Environmental",
    "panels.pestelLegal": "Legal",
    "panels.docIntensity": "Intensity {value}/5",
    "panels.quadrantStar": "Star",
    "panels.quadrantCashCow": "Cash Cow",
    "panels.quadrantQuestionMark": "Question Mark",
    "panels.quadrantDog": "Dog",
    "panels.bcgProduct": "Product / BU",
    "panels.bcgGrowth": "Growth",
    "panels.bcgRelShare": "Rel. Share",
    "panels.bcgRevenue": "Revenue",
    "panels.bcgQuadrant": "Quadrant",
    "panels.ansoffRisk": "Risk: {risk}",
    "panels.sipocSuppliers": "Suppliers",
    "panels.sipocInputs": "Inputs",
    "panels.sipocProcess": "Process",
    "panels.sipocOutputs": "Outputs",
    "panels.sipocCustomers": "Customers",
    "panels.vcSupport": "Support Activities",
    "panels.vcCost": "Cost: {cost}%",
    "panels.vcDiff": "Diff: {diff}",
    "panels.rcProblem": "Problem: {problem}",
    "panels.rcWhy": "Why {n}",
    "panels.rcRootCauseSuffix": " — Root Cause",
    "panels.scqaTitle": "Problem Scoping — SCQA Framework",
    "panels.scqaSituation": "Situation",
    "panels.scqaComplication": "Complication",
    "panels.scqaQuestion": "Question",
    "panels.scqaAnswer": "Answer",
    "panels.synthesisTitle": "Synthesis — Pyramid Principle",
    "panels.governingThought": "Governing Thought",
    "panels.keyLine": "Key Line {n}",
    "panels.communicationTitle": "Communication — Slide Deck",
    "panels.slideN": "Slide {n}",
    "panels.sourcesLabel": "Sources: {sources}",
    "panels.docTitle": "{company} — Strategy Report",
    "panels.strategicAnalysis": "Strategic Analysis — {industry}",
    "panels.generatedByDate": "{date} · Generated by mckinsead",
    "panels.footerTagline": "Generated by mckinsead — Agentic Strategy Cockpit",
  },
  fr: {
    // Sources panel
    "panels.sourcesAttached": "({count} jointe(s))",
    "panels.figuresEstimates":
      "les chiffres seront étiquetés comme estimations",
    "panels.sourcesIntro":
      "Joignez des rapports, des exports ou des notes : la génération les citera en [S1], [S2], … Tout élément sans source est étiqueté comme estimation ou donnée manquante — jamais présenté comme un fait. Fichiers texte (.txt, .md, .csv, .json) et PDF jusqu'à 2 Mo ; les PDF scannés sans texte doivent être collés.",
    "panels.web": "web",
    "panels.chars": "{count} caractères",
    "panels.truncated": " (tronqué)",
    "panels.removeSourceTitle": "Retirer {name}",
    "panels.removeSourceLabel": "Retirer la source {name}",
    "panels.removeSourceFailed": "Impossible de retirer la source.",
    "panels.uploadTextFiles": "Téléverser des fichiers texte",
    "panels.rerunHint":
      "Relancez la génération après avoir ajouté des sources pour obtenir les citations.",
    "panels.pasteNamePlaceholder":
      "Nom de la source collée (ex. dossier du board T3)",
    "panels.pasteTextPlaceholder": "Collez le texte de la source ici…",
    "panels.addPastedSource": "Ajouter la source collée",
    "panels.pastedNotes": "Notes collées",
    "panels.webResearch": "Recherche web ({provider})",
    "panels.researchQueryPlaceholder":
      "Requête optionnelle — par défaut, votre question stratégique",
    "panels.researchWeb": "Lancer la recherche web",
    "panels.researchHint":
      "Les résultats sont joints ci-dessus comme sources citables. La recherche ne se lance qu'à votre clic — aucune recherche automatique.",
    "panels.fileTooLarge":
      "{name} est trop volumineux (max. {max} Mo de texte).",
    "panels.fileNoText": "{name} ne contient aucun texte.",
    "panels.uploadFailed": "Le téléversement a échoué.",
    "panels.webResearchFailed": "La recherche web a échoué.",
    "panels.addSourceFailed": "Impossible d'ajouter la source.",
    "panels.sourcesCited": "Sources citées",
    "panels.sourceFallback": "Source",
    "panels.estimatesNoSource": "Estimations — sans source jointe",
    "panels.estimateBadge": "estimation",

    // Shared panel chrome
    "panels.saveChanges": "Enregistrer les modifications",
    "panels.savedCheck": "Enregistré ✓",
    "panels.copiedCheck": "Copié ✓",

    // Decision memo chrome
    "panels.memoTitle": "Mémo de décision (une page)",
    "panels.memoIntro":
      "Un mémo d'une page à envoyer à un associé ou un board : problème clair, recommandation d'abord, preuves citées, estimations étiquetées, risques, et la décision demandée.",
    "panels.memoGenerate": "Générer le mémo",
    "panels.memoGenerating": "Rédaction du mémo…",
    "panels.memoNeedWork":
      "Terminez d'abord une synthèse, une analyse ou des slides — le mémo se construit à partir de ce travail.",
    "panels.memoEditHint":
      "Modifiez librement avant d'exporter — une ligne par point pour les listes.",
    "panels.memoCopy": "Copier (markdown / e-mail)",
    "panels.memoFailed": "La génération du mémo a échoué.",

    // Partner review chrome
    "panels.reviewTitle": "Revue partner / red team",
    "panels.reviewIntro":
      "Avant le deck et le mémo finaux, un associé sceptique attaque la recommandation : hypothèses fragiles, angles morts, questions dures d'un board, et corrections concrètes.",
    "panels.reviewGenerate": "Lancer la revue partner",
    "panels.reviewRegenerate": "Relancer la revue",
    "panels.reviewGenerating": "Le partner relit et attaque…",
    "panels.reviewNeedWork":
      "Terminez d'abord la synthèse ou les slides — la revue juge une recommandation existante.",
    "panels.reviewStale":
      "Le travail en amont a changé depuis cette revue — relancez-la avant de décider.",
    "panels.reviewEditHint":
      "Modifiez librement — une ligne par point pour les listes. Appliquez chaque correction dans la synthèse, les slides ou le mémo, ou écartez-la avec une raison.",
    "panels.reviewFailed": "La revue partner a échoué.",

    // Action plan chrome
    "panels.planTitle": "Plan d'action 90 jours + KPI",
    "panels.planIntro":
      "La recommandation ne vaut que par l'exécution : initiatives priorisées, jalons à 30/60/90 jours, un KPI par initiative et un point hebdomadaire.",
    "panels.planGenerate": "Générer le plan 90 jours",
    "panels.planRegenerate": "Régénérer le plan",
    "panels.planGenerating": "Construction du plan d'exécution…",
    "panels.planNeedWork":
      "Terminez d'abord la synthèse, les slides ou le mémo — le plan exécute une recommandation existante.",
    "panels.planStale":
      "La recommandation a changé depuis ce plan — régénérez-le avant de piloter dessus.",
    "panels.planEditHint":
      "Modifiez librement : assignez un responsable, remplissez les points de départ et cibles réels (___ = à compléter), cochez les jalons et faites le point KPI chaque semaine.",
    "panels.planCopyMarkdown": "Copier en markdown",
    "panels.planFailed": "La génération du plan d'action a échoué.",
    "panels.planProgress":
      "{done}/{total} avancement · {initiativesDone}/{initiativesTotal}",

    // Steering committee chrome (sprint 20)
    "panels.committeeTitle": "Comité de pilotage hebdomadaire",
    "panels.committeeIntro":
      "Le rituel hebdomadaire qui rend le plan 90 jours réel : un pré-read construit depuis vos points KPI, un ordre du jour, un journal de décisions, et l'historique de chaque comité.",
    "panels.committeeNeedPlan":
      "Générez d'abord le plan d'action 90 jours — le comité pilote son exécution.",
    "panels.committeeNext": "Prochain comité",
    "panels.committeeOverdue": "En retard — tenez-le ou reprogrammez-le",
    "panels.committeeNone": "Pas encore programmé",
    "panels.committeeSummary": "Générer la synthèse IA",
    "panels.committeeSummaryRegenerate": "Régénérer la synthèse",
    "panels.committeeSummaryGenerating": "Rédaction de la synthèse…",
    "panels.committeeSummaryFailed": "La génération de la synthèse a échoué.",
    "panels.committeePreRead":
      "Pré-read (depuis vos données, aucun chiffre inventé)",
    "panels.committeeAgenda": "Ordre du jour (un point par ligne)",
    "panels.committeeDecisions": "Journal de décisions",
    "panels.committeeDecisionPlaceholder": "Décision à prendre…",
    "panels.committeeAddDecision": "Ajouter la décision",
    "panels.committeeNoDecisions":
      "Aucune décision journalisée pour l'instant.",
    "panels.committeeRecord": "Enregistrer le comité tenu",
    "panels.committeeRecorded": "Comité enregistré — prochain dans une semaine",
    "panels.committeeHistory": "Historique des comités",
    "panels.committeeNoHistory": "Aucun comité tenu pour l'instant.",
    "panels.committeeCopy": "Copier le pack (markdown / e-mail)",
    "panels.committeeOpenDecisions": "{count} décision(s) ouverte(s)",

    // Export panel
    "panels.exportSections": "Sections d'export",
    "panels.navPartnerReview": "1 · Revue partner",
    "panels.navDecisionMemo": "2 · Mémo de décision",
    "panels.navActionPlan": "3 · Plan 90 jours",
    "panels.navCommittee": "4 · Comité de pilotage",
    "panels.navExportFiles": "5 · Exporter les fichiers",
    "panels.exportTitle": "Export",
    "panels.exportDesc":
      "Téléchargez le deck et le rapport — PowerPoint, PDF, ou slides légères Marp/Mermaid",
    "panels.reportContents": "Contenu du rapport",
    "panels.problemFraming": "Cadrage du problème (SCQA)",
    "panels.answerFirst": "Réponse d'abord (synthèse pyramidale)",
    "panels.communicationSlides": "Slides de communication",
    "panels.boardCheck": "Contrôle « prêt pour le board »",
    "panels.boardNoIssues":
      "Aucun problème détecté — titres d'action, messages clés et sources sont en ordre.",
    "panels.boardSummary":
      "{errors} à corriger · {warnings} avertissements · {infos} conseils. Vous pouvez quand même exporter.",
    "panels.boardMore": "…et {count} de plus.",
    "panels.appendixVisual":
      "PowerPoint inclura {count} visuel d'annexe issu de vos données de frameworks (estimations étiquetées sur les slides).",
    "panels.appendixVisuals":
      "PowerPoint inclura {count} visuels d'annexe issus de vos données de frameworks (estimations étiquetées sur les slides).",
    "panels.downloadPptx": "Télécharger le deck PowerPoint",
    "panels.fmtPdfReport": "Rapport PDF",
    "panels.fmtPdfReportDesc": "Rapport stratégique prêt à imprimer",
    "panels.fmtHtmlReport": "Rapport HTML",
    "panels.fmtHtmlReportDesc": "Dans le navigateur, partageable",
    "panels.fmtPptx": "PowerPoint (.pptx)",
    "panels.fmtPptxDesc": "Deck de présentation modifiable",
    "panels.fmtMarp": "Marp Markdown (.md)",
    "panels.fmtMarpDesc": "Slides légères : Markdown + Mermaid + CSS",
    "panels.fmtSlidesHtml": "Slides HTML",
    "panels.fmtSlidesHtmlDesc": "Deck autonome, diagrammes rendus",
    "panels.fmtSlidesPdf": "Slides PDF",
    "panels.fmtSlidesPdfDesc":
      "Feuille de style d'impression, une slide 16:9 par page",
    "panels.fmtJson": "JSON structuré",
    "panels.fmtJsonDesc": "Données des slides et des frameworks",
    "panels.theme": "Thème",
    "panels.themeCabinet": "Cabinet (pétrole et laiton)",
    "panels.themeMinimal": "Minimal",
    "panels.themeDark": "Sombre",
    "panels.brandLabel": "Votre marque sur le deck",
    "panels.brandPlaceholder":
      "Entreprise / texte du logo (par défaut, l'entreprise de la mission)",
    "panels.accentColour": "Couleur d'accent",
    "panels.saveBrand": "Enregistrer la marque",
    "panels.brandHint":
      "Affichée sur la couverture et les pieds de page, enregistrée sur votre compte. Texte et couleur uniquement — le téléversement d'un logo n'est pas encore pris en charge.",
    "panels.hidePreview": "Masquer l'aperçu des slides",
    "panels.showPreview": "Aperçu des slides (Markdown + Mermaid + CSS)",
    "panels.generatingDots": "Génération...",
    "panels.exportAs": "Exporter au format {format}",
    "panels.noFrameworkData":
      "Aucune donnée de framework générée pour l'instant. Allez à l'étape Diagnostic et générez d'abord des analyses.",
    "panels.exportSlidesFirst":
      "Générez un deck de slides de communication avant d'exporter les slides.",
    "panels.exportPptxFirst":
      "Générez un deck de slides de communication avant d'exporter vers PowerPoint.",
    "panels.popupBlocked":
      "Fenêtre bloquée : le HTML des slides a été téléchargé à la place — ouvrez-le et imprimez-le en PDF (une slide par page).",
    "panels.exportFailed": "L'export stratégique a échoué.",

    // Framework names
    "panels.fwSwot": "Analyse SWOT",
    "panels.fwPestel": "Analyse PESTEL",
    "panels.fwPorter5": "Les cinq forces de Porter",
    "panels.fwBcg": "Matrice BCG",
    "panels.fwAnsoff": "Matrice d'Ansoff",
    "panels.fwSipoc": "SIPOC",
    "panels.fwValueChain": "Analyse de la chaîne de valeur",
    "panels.fwRootCause": "Analyse des causes racines",

    // Exported report document strings
    "panels.swotStrengths": "Forces",
    "panels.swotWeaknesses": "Faiblesses",
    "panels.swotOpportunities": "Opportunités",
    "panels.swotThreats": "Menaces",
    "panels.pestelPolitical": "Politique",
    "panels.pestelEconomic": "Économique",
    "panels.pestelSocial": "Social",
    "panels.pestelTechnological": "Technologique",
    "panels.pestelEnvironmental": "Environnemental",
    "panels.pestelLegal": "Juridique",
    "panels.docIntensity": "Intensité {value}/5",
    "panels.quadrantStar": "Étoile",
    "panels.quadrantCashCow": "Vache à lait",
    "panels.quadrantQuestionMark": "Dilemme",
    "panels.quadrantDog": "Poids mort",
    "panels.bcgProduct": "Produit / BU",
    "panels.bcgGrowth": "Croissance",
    "panels.bcgRelShare": "Part rel.",
    "panels.bcgRevenue": "Chiffre d'affaires",
    "panels.bcgQuadrant": "Quadrant",
    "panels.ansoffRisk": "Risque : {risk}",
    "panels.sipocSuppliers": "Fournisseurs",
    "panels.sipocInputs": "Entrées",
    "panels.sipocProcess": "Processus",
    "panels.sipocOutputs": "Sorties",
    "panels.sipocCustomers": "Clients",
    "panels.vcSupport": "Activités de soutien",
    "panels.vcCost": "Coût : {cost} %",
    "panels.vcDiff": "Diff. : {diff}",
    "panels.rcProblem": "Problème : {problem}",
    "panels.rcWhy": "Pourquoi {n}",
    "panels.rcRootCauseSuffix": " — Cause racine",
    "panels.scqaTitle": "Cadrage du problème — framework SCQA",
    "panels.scqaSituation": "Situation",
    "panels.scqaComplication": "Complication",
    "panels.scqaQuestion": "Question",
    "panels.scqaAnswer": "Réponse",
    "panels.synthesisTitle": "Synthèse — principe de la pyramide",
    "panels.governingThought": "Idée directrice",
    "panels.keyLine": "Axe clé {n}",
    "panels.communicationTitle": "Communication — deck de slides",
    "panels.slideN": "Diapositive {n}",
    "panels.sourcesLabel": "Sources : {sources}",
    "panels.docTitle": "{company} — Rapport stratégique",
    "panels.strategicAnalysis": "Analyse stratégique — {industry}",
    "panels.generatedByDate": "{date} · Généré par mckinsead",
    "panels.footerTagline":
      "Généré par mckinsead — Cockpit de stratégie agentique",
  },
} as const;
