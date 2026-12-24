export const engagement = {
  en: {
    "engagement.stage.scope": "Scope",
    "engagement.stage.diagnose": "Diagnose",
    "engagement.stage.hypothesize": "Hypothesize",
    "engagement.stage.analyze": "Analyze",
    "engagement.stage.synthesize": "Synthesize",
    "engagement.stage.communicate": "Communicate",
    "engagement.stage.export": "Export",
    "engagement.framework.porter5": "Porter's 5",
    "engagement.framework.porterFiveForces": "Porter's Five Forces",
    "engagement.framework.bcgMatrix": "BCG Matrix",
    "engagement.framework.ansoffMatrix": "Ansoff Matrix",
    "engagement.framework.valueChain": "Value Chain",
    "engagement.framework.rootCause": "Root Cause",
    "engagement.autopilot": "Autopilot",
    "engagement.page.loading": "Loading engagement",
    "engagement.page.noAccessTitle": "You don't have access to this engagement",
    "engagement.page.noAccessBody":
      "This engagement is not shared with the account you are signed in with ({email}). If you were invited, sign in with the exact email address the invitation was sent to, or ask the owner to invite this address.",
    "engagement.page.noAccessUnknownEmail": "unknown email",
    "engagement.page.switchAccount": "Sign out and switch account",
    "engagement.page.backToDashboard": "Back to dashboard",
    "engagement.page.sharedRole": "Shared · {role}",
    "engagement.page.versions": "Versions",
    "engagement.page.versionHistory": "Version History",
    "engagement.page.versionHistoryDesc":
      "Save snapshots of your engagement and restore previous versions.",
    "engagement.page.versionLabelPlaceholder": "Version label (optional)",
    "engagement.page.noVersions":
      "No versions saved yet. Save a snapshot to track your progress.",
    "engagement.page.restoreConfirm":
      'Restore "{label}"? Current unsaved changes will be overwritten.',
    "engagement.page.viewerNotice":
      "You're viewing this engagement read-only. You can browse every stage and export the deck; ask the owner for editor access to make changes.",
    "engagement.page.commenterNotice":
      "You can view, export and chat on this engagement. Ask the owner for editor access to change the work or run generation.",
    "engagement.page.progress": "Progress",
    "engagement.page.stageAria": "{stage} stage",
    "engagement.page.stageCheckpointAria": "{stage} stage, checkpoint",
    "engagement.page.frameworksCompleted": "{done}/8 frameworks completed",
    "engagement.page.frameworksGenerating": " · {count} generating...",
    "engagement.page.openConsultant": "Open AI Strategy Consultant",
    "engagement.page.openConsultantChat": "Open AI strategy consultant chat",
    "engagement.page.approveCheckpointBefore":
      "Approve the checkpoint at the {stage} stage before proceeding.",
    "engagement.page.couldNotReturn":
      "Could not return to the stage that needs approval.",
    "engagement.page.couldNotChangeStage":
      "Could not change the engagement stage.",
    "engagement.checkpoint.approving": "Approving...",
    "engagement.checkpoint.approved": "Checkpoint approved",
    "engagement.checkpoint.approveAndContinue":
      "Approve checkpoint and continue",
    "engagement.checkpoint.couldNotApprove":
      "Could not approve the checkpoint.",
    "engagement.problem.reformulationFailed": "Reformulation failed.",
    "engagement.problem.couldNotPrepareQuestions":
      "Could not prepare questions.",
    "engagement.problem.couldNotConfirm": "Could not confirm.",
    "engagement.scoping.title": "Problem Scoping - SCQA Framework",
    "engagement.scoping.descInput":
      "Describe your problem in plain words. The AI will structure it using SCQA.",
    "engagement.scoping.descReview":
      "Review the AI-inferred SCQA below. Edit any field before approving.",
    "engagement.scoping.describe": "Describe your problem or idea",
    "engagement.scoping.placeholder":
      'e.g. "Our B2B SaaS CRM company grew 20% YoY but a competitor launched AI at half our price. We are losing enterprise deals."',
    "engagement.scoping.analyzing": "Analyzing with AI...",
    "engagement.scoping.infer": "Infer SCQA with AI",
    "engagement.scoping.enterManually": "Enter manually",
    "engagement.scoping.fillDirectly": "Fill in the SCQA fields directly.",
    "engagement.scoping.orAi": "Or use AI inference",
    "engagement.scoping.originalProblem": "Your original problem:",
    "engagement.scoping.aiInferred":
      "AI inferred SCQA structure. Edit any field as needed.",
    "engagement.scoping.checkpoint":
      "Checkpoint: Approve problem framing before proceeding",
    "engagement.scoping.approveCheckpoint": "Approve checkpoint",
    "engagement.scoping.couldNotUpdateCheckpoint":
      "Could not update the checkpoint.",
    "engagement.scoping.inferFailed":
      "Failed to infer SCQA. Please try again or enter manually.",
    "engagement.scoping.unexpectedError": "An unexpected error occurred.",
    "engagement.scoping.situation": "Situation",
    "engagement.scoping.complication": "Complication",
    "engagement.scoping.question": "Question",
    "engagement.scoping.answer": "Answer (Hypothesis)",
    "engagement.autopilot.stepClarify": "Clarify the problem",
    "engagement.autopilot.stepFrame": "Frame the decision",
    "engagement.autopilot.stepDiagnose": "Diagnose (8 lenses)",
    "engagement.autopilot.stepAgreeTest": "Agree what to test",
    "engagement.autopilot.stepTestPlan": "Test plan & data gaps",
    "engagement.autopilot.stepAgreeAnswer": "Agree the answer",
    "engagement.autopilot.stepPartnerReview": "Partner review",
    "engagement.autopilot.stepApproveDeck": "Approve the deck",
    "engagement.autopilot.stepDownload": "Download",
    "engagement.autopilot.somethingWrong": "Something went wrong.",
    "engagement.autopilot.couldNotPrepareInterview":
      "Could not prepare interview questions.",
    "engagement.autopilot.couldNotFrame": "Could not frame the problem.",
    "engagement.autopilot.couldNotHypothesisTree":
      "Could not build the hypothesis tree.",
    "engagement.autopilot.couldNotTestPlan": "Could not build the test plan.",
    "engagement.autopilot.couldNotPartnerReview":
      "Could not run the partner review.",
    "engagement.autopilot.couldNotDeck": "Could not build the deck.",
    "engagement.autopilot.couldNotReformulate":
      "Could not reformulate the problem.",
    "engagement.autopilot.couldNotAnswer": "Could not write the answer.",
    "engagement.autopilot.researchFailedNotice":
      "Web research didn't complete ({message}) Continuing without web sources — you can retry from Sources & evidence.",
    "engagement.autopilot.unknownError": "unknown error",
    "engagement.autopilot.analysesFailed":
      "{failed} of 8 analyses failed. Retry them below, or continue with the {succeeded} that succeeded.",
    "engagement.autopilot.researchFirst": "Research the web first",
    "engagement.autopilot.researchDone":
      "Web research already ran for this engagement — sources are attached below.",
    "engagement.autopilot.researchDesc":
      "Before the diagnosis, autopilot searches the web (Tavily) and attaches sources so claims can be cited. This spends Tavily search credits.",
    "engagement.autopilot.researchNotConfigured":
      "Web research isn't configured on this deployment, so autopilot will use only sources you attach.",
    "engagement.autopilot.editFirst": "Edit first",
    "engagement.autopilot.desc":
      "Describe the decision, approve each checkpoint, download the deck. You can switch to the manual stages at any time — nothing is lost.",
    "engagement.autopilot.close": "Close autopilot",
    "engagement.autopilot.turnOff":
      "Turn off autopilot (manual stages stay available)",
    "engagement.autopilot.retry": "Retry",
    "engagement.autopilot.describeDecision":
      "Describe your decision or problem",
    "engagement.autopilot.problemPlaceholder":
      "e.g. Growth has stalled for two quarters. Should we cut prices, launch a cheaper tier, or double down on enterprise?",
    "engagement.autopilot.reformulating": "Reformulating your problem...",
    "engagement.autopilot.start": "Start autopilot",
    "engagement.autopilot.framedTitle":
      "Here's how we've framed it — does this look right?",
    "engagement.autopilot.whereYouAre": "Where you are",
    "engagement.autopilot.whatChanged": "What changed",
    "engagement.autopilot.theDecision": "The decision",
    "engagement.autopilot.firstHypothesis": "Our first hypothesis",
    "engagement.autopilot.looksRight": "Looks right — run the diagnosis",
    "engagement.autopilot.researching": "Researching the web first...",
    "engagement.autopilot.diagnosing":
      "Diagnosing through 8 lenses ({done}/8 done{running})",
    "engagement.autopilot.diagnosingRunning": ", {count} running",
    "engagement.autopilot.frameworkFailedAgain": "{name} failed again.",
    "engagement.autopilot.generationInProgress":
      "Generation is already in progress — it will update here as each analysis lands.",
    "engagement.autopilot.resumeIncomplete": "Resume incomplete analyses",
    "engagement.autopilot.continueWithAnalyses":
      "Continue with {count} completed analyses",
    "engagement.autopilot.buildingHypotheses":
      "Building the hypotheses worth testing...",
    "engagement.autopilot.buildingTestPlan":
      "Building your test plan and flagging data gaps...",
    "engagement.autopilot.buildingDeck": "Building your deck...",
    "engagement.autopilot.hypothesesTitle":
      "These are the hypotheses we'd test. Agree?",
    "engagement.autopilot.agreeTestPlan": "Agree — build the test plan",
    "engagement.autopilot.testPlanReady":
      "Your test plan is ready. Before we write the answer, here is what we still don't know:",
    "engagement.autopilot.noDataGaps":
      "No major data gaps flagged. You can add evidence in the Analyze stage, or continue and validate later.",
    "engagement.autopilot.continueWriteAnswer": "Continue — write the answer",
    "engagement.autopilot.answerTitle":
      "Here's the answer in one line — does it hold up?",
    "engagement.autopilot.yesBuildDeck": "Yes — build the deck",
    "engagement.autopilot.reviewCouldNotRun":
      "The partner review could not run. You can continue to deck approval anyway, or retry.",
    "engagement.autopilot.continueAnyway": "Continue anyway — approve the deck",
    "engagement.autopilot.deckReadyApprove":
      "Your deck is ready ({count} slides). Approve it for export?",
    "engagement.autopilot.approveDeck": "Approve deck",
    "engagement.autopilot.deckReady": "Your deck is ready",
    "engagement.autopilot.theAnswer": "The answer: ",
    "engagement.autopilot.topDataGaps":
      "Top data gaps to validate before you act:",
    "engagement.autopilot.goToDownload": "Go to download (PowerPoint)",
    "engagement.share.roleViewer": "Viewer — view & export only",
    "engagement.share.roleCommenter": "Commenter — view, export & chat",
    "engagement.share.roleEditor": "Editor — edit & generate too",
    "engagement.share.invited":
      "Invited {email} as {role}. Send them the link below — access starts when they sign in with that email.",
    "engagement.share.couldNotInvite": "Could not invite.",
    "engagement.share.linkCopied":
      "Link copied. Send it to the people you invited.",
    "engagement.share.couldNotCopy":
      "Could not copy — copy the link manually below.",
    "engagement.share.title": "Share this engagement",
    "engagement.share.desc":
      "Invite your co-founder, board member or adviser. Access starts when they sign in with the invited email address.",
    "engagement.share.emailPlaceholder": "name@company.com",
    "engagement.share.invite": "Invite",
    "engagement.share.copyLink": "Copy link",
    "engagement.share.linkShare": "Link share",
    "engagement.share.couldNotChangeRole": "Could not change role.",
    "engagement.share.roleFor": "Role for {email}",
    "engagement.share.shareFallback": "share",
    "engagement.share.revoke": "Revoke access",
    "engagement.share.couldNotRevoke": "Could not revoke access.",
    "engagement.share.nobodyElse": "Nobody else has access yet.",
    "engagement.share.emailNotConfigured":
      "Invite emails are not configured yet — copy the link and send it yourself.",
    "engagement.share.emailSent": "Invite email sent to {email}.",
    "engagement.share.emailFailed":
      "Invite saved, but the email could not be sent — copy the link instead.",
    "engagement.share.resend": "Resend invite email",
    "engagement.share.statusSent": "Email sent",
    "engagement.share.statusFailed": "Email failed",
    "engagement.hypothesis.statusOpen": "Open",
    "engagement.hypothesis.statusTesting": "Testing",
    "engagement.hypothesis.statusConfirmed": "Confirmed",
    "engagement.hypothesis.statusRejected": "Rejected",
    "engagement.hypothesis.couldNotSaveStatus":
      "Could not save the hypothesis status: {message}",
    "engagement.hypothesis.unknownSaveError": "Unknown save error.",
    "engagement.hypothesis.title": "Hypothesis Tree",
    "engagement.hypothesis.desc":
      "Structure hypotheses hierarchically — each must be testable and MECE",
    "engagement.hypothesis.frameworksReady": "{count} framework(s) ready",
    "engagement.hypothesis.generate": "Generate Hypothesis Tree",
    "engagement.hypothesis.regenerate": "Regenerate Hypothesis Tree",
    "engagement.hypothesis.treeView": "Tree view",
    "engagement.hypothesis.listView": "List view",
    "engagement.hypothesis.meceCoverage": "MECE Coverage",
    "engagement.hypothesis.testedCount": "{percent}% ({tested}/{total} tested)",
    "engagement.hypothesis.strategicQuestion": "{company} — Strategic Question",
    "engagement.hypothesis.enterPlaceholder": "Enter hypothesis...",
    "engagement.hypothesis.priority": "Priority",
    "engagement.hypothesis.priorityHigh": "High",
    "engagement.hypothesis.priorityMedium": "Medium",
    "engagement.hypothesis.priorityLow": "Low",
    "engagement.hypothesis.evidencePlaceholder": "Evidence / notes...",
    "engagement.hypothesis.subPlaceholder": "Sub-hypothesis...",
    "engagement.hypothesis.subHypothesis": "Sub-hypothesis",
    "engagement.hypothesis.add": "Add Hypothesis",
    "engagement.hypothesis.checkpoint":
      "Checkpoint: Approve the hypothesis tree before analysis",
    "engagement.analysis.methodDescriptive": "Descriptive",
    "engagement.analysis.methodDescriptiveDesc":
      "Summarize what the data shows",
    "engagement.analysis.methodComparative": "Comparative",
    "engagement.analysis.methodComparativeDesc":
      "Benchmark against peers/history",
    "engagement.analysis.methodCausal": "Causal",
    "engagement.analysis.methodCausalDesc": "Test cause-effect relationships",
    "engagement.analysis.methodForecasting": "Forecasting",
    "engagement.analysis.methodForecastingDesc": "Project future outcomes",
    "engagement.analysis.methodQualitative": "Qualitative",
    "engagement.analysis.methodQualitativeDesc": "Expert interviews & surveys",
    "engagement.analysis.title": "Analysis",
    "engagement.analysis.desc":
      "Generate practical tests for your hypotheses using the available framework evidence",
    "engagement.analysis.generating": "Generating analysis...",
    "engagement.analysis.updateWithInputs": "Update analysis with saved inputs",
    "engagement.analysis.generate": "Generate Analysis",
    "engagement.analysis.saveEachFirst":
      "Save each response before updating the analysis.",
    "engagement.analysis.couldNotSaveGap":
      "Could not save the information for this data gap.",
    "engagement.analysis.couldNotGenerate": "Could not generate the analysis.",
    "engagement.report.criteriaDefined": "Decision criteria defined",
    "engagement.report.criteriaNeeded": "Decision criteria needed",
    "engagement.report.method": "Analysis method",
    "engagement.report.metrics": "Decision metrics",
    "engagement.report.dataToGather": "Data to gather",
    "engagement.report.executionSteps": "Execution steps",
    "engagement.report.supports": "Supports the hypothesis",
    "engagement.report.rejects": "Rejects the hypothesis",
    "engagement.report.closeGap": "Close this data gap",
    "engagement.report.addEvidence": "Add evidence or context",
    "engagement.report.savedToEngagement": "Saved to this engagement",
    "engagement.report.unsavedChanges": "Unsaved changes",
    "engagement.report.noGapFlagged":
      "No specific data gap was flagged. Add any evidence or context that could strengthen this test.",
    "engagement.report.whatCanYouProvide": "What information can you provide?",
    "engagement.report.gapPlaceholder":
      "Add known figures, evidence, sources, or context…",
    "engagement.report.savedNote":
      "Saved with this engagement and used when you update the analysis.",
    "engagement.report.updateResponse": "Update response",
    "engagement.report.saveResponse": "Save response",
    "engagement.report.strategicAnalysis": "Strategic analysis",
    "engagement.report.checkpointReady": "Checkpoint · Decision-ready analysis",
    "engagement.report.testPlan": "Strategic test plan",
    "engagement.report.desc":
      "A practical sequence of tests, evidence to collect, and thresholds for deciding whether each hypothesis holds.",
    "engagement.report.tests": "tests",
    "engagement.report.decisionReady": "decision-ready",
    "engagement.report.recommendedSequence": "Recommended sequence",
    "engagement.report.viewComplete": "View complete generated analysis",
    "engagement.synthesis.couldNotGenerate":
      "Could not generate the synthesis.",
    "engagement.synthesis.title": "Synthesis — Pyramid Principle",
    "engagement.synthesis.desc":
      "Structure the narrative: Governing Thought → Key Lines → Supporting Evidence",
    "engagement.synthesis.generating": "Generating synthesis...",
    "engagement.synthesis.generate": "Generate Synthesis",
    "engagement.synthesis.governingThought": "Governing Thought",
    "engagement.synthesis.governingPlaceholder":
      "Enter your governing thought — the one-sentence answer to the strategic question...",
    "engagement.synthesis.keyLine": "Key Line {number}",
    "engagement.synthesis.supportingPlaceholder": "Supporting argument...",
    "engagement.synthesis.evidenceLinked":
      "Evidence will be linked from your analyses",
    "engagement.synthesis.checkpoint":
      "Checkpoint: Approve the pyramid structure before building slides",
    "engagement.communication.couldNotSaveSlides":
      "Could not save slide changes.",
    "engagement.communication.couldNotGenerateSlides":
      "Could not generate the slides.",
    "engagement.communication.title": "Communication — Slide Builder",
    "engagement.communication.desc":
      "Build the deck with consulting slide grammar: action title ≤14 words + body + sources",
    "engagement.communication.generatingSlides": "Generating slides...",
    "engagement.communication.regenerateDeck": "Regenerate Slide Deck",
    "engagement.communication.generateDeck": "Generate Slide Deck",
    "engagement.communication.savingSlides": "Saving slide changes...",
    "engagement.communication.slidesSaved": "Slide changes saved",
    "engagement.communication.slidesUnsaved": "Unsaved slide changes",
    "engagement.communication.slideNumber": "Slide {number}",
    "engagement.communication.actionTitlePlaceholder":
      "Action title (14 words or fewer)",
    "engagement.communication.bodyPlaceholder":
      "Evidence and supporting points",
    "engagement.communication.sourcesPlaceholder": "Sources (one per line)",
    "engagement.communication.checkpoint":
      "Checkpoint: Approve the final deck before export",
    "engagement.framework.generateAll": "Generate All",
    "engagement.framework.autoPilot": "Auto-Pilot",
    "engagement.framework.autoPilotRunning": "Running Auto-Pilot...",
    "engagement.framework.autoPilotTitle":
      "Auto-Pilot: Generate all frameworks + AI synthesis",
    "engagement.framework.synthesisPrompt":
      "Based on all the frameworks you just analyzed, provide a synthesis of the top 5 strategic insights, key risks, and recommended next steps. Be specific and actionable.",
    "engagement.framework.regenerateNamed": "Regenerate {name}",
    "engagement.framework.generateNamed": "Generate {name}",
    "engagement.framework.generateWithAi": "Generate with AI",
    "engagement.framework.generationFailed": "Generation failed: {error}",
    "engagement.framework.unknownError": "Unknown error",
    "engagement.framework.generatingBanner":
      "AI is generating this analysis... This may take 15-30 seconds.",
    "engagement.framework.removeItem": "Remove item",
    "engagement.framework.addItemPlaceholder": "Add item...",
    "engagement.framework.swotTitle": "SWOT Analysis",
    "engagement.framework.swotDesc":
      "Strengths, Weaknesses, Opportunities, Threats — all items should be MECE",
    "engagement.framework.strengths": "Strengths",
    "engagement.framework.weaknesses": "Weaknesses",
    "engagement.framework.opportunities": "Opportunities",
    "engagement.framework.threats": "Threats",
    "engagement.framework.pestelTitle": "PESTEL Analysis",
    "engagement.framework.pestelDesc":
      "Political, Economic, Social, Technological, Environmental, Legal factors",
    "engagement.framework.pestelPolitical": "Political",
    "engagement.framework.pestelEconomic": "Economic",
    "engagement.framework.pestelSocial": "Social",
    "engagement.framework.pestelTechnological": "Technological",
    "engagement.framework.pestelEnvironmental": "Environmental",
    "engagement.framework.pestelLegal": "Legal",
    "engagement.framework.porterDesc":
      "Assess industry attractiveness through 5 competitive forces",
    "engagement.framework.intensity": "Intensity:",
    "engagement.framework.overallAttractiveness":
      "Overall industry attractiveness:",
    "engagement.framework.attractive": "Attractive",
    "engagement.framework.moderate": "Moderate",
    "engagement.framework.challenging": "Challenging",
    "engagement.framework.notAvailable": "N/A",
    "engagement.framework.averageIntensity": "— Average intensity: {value}/5",
    "engagement.framework.forceRivalry": "Competitive Rivalry",
    "engagement.framework.forceNewEntrants": "Threat of New Entrants",
    "engagement.framework.forceBuyers": "Bargaining Power of Buyers",
    "engagement.framework.forceSuppliers": "Bargaining Power of Suppliers",
    "engagement.framework.forceSubstitutes": "Threat of Substitutes",
    "engagement.framework.bcgTitle": "BCG Growth-Share Matrix",
    "engagement.framework.bcgDesc":
      "Classify business units by market growth rate and relative market share",
    "engagement.framework.bcgStar": "Star",
    "engagement.framework.bcgCashCow": "Cash Cow",
    "engagement.framework.bcgQuestionMark": "Question Mark",
    "engagement.framework.bcgDog": "Dog",
    "engagement.framework.bcgQuestionMarksHeading":
      "Question Marks — High Growth / Low Share",
    "engagement.framework.bcgStarsHeading": "Stars — High Growth / High Share",
    "engagement.framework.bcgDogsHeading": "Dogs — Low Growth / Low Share",
    "engagement.framework.bcgCashCowsHeading":
      "Cash Cows — Low Growth / High Share",
    "engagement.framework.productBu": "Product / BU",
    "engagement.framework.growthPercent": "Growth %",
    "engagement.framework.relativeSharePercent": "Rel. Share %",
    "engagement.framework.revenue": "Revenue $M",
    "engagement.framework.quadrant": "Quadrant",
    "engagement.framework.percentValue": "{value}%",
    "engagement.framework.revenueValue": "$ {value}M",
    "engagement.framework.ansoffTitle": "Ansoff Growth Matrix",
    "engagement.framework.ansoffDesc":
      "Map growth strategies by product-market combinations",
    "engagement.framework.ansoffPenetration": "Market Penetration",
    "engagement.framework.ansoffProductDev": "Product Development",
    "engagement.framework.ansoffMarketDev": "Market Development",
    "engagement.framework.ansoffDiversification": "Diversification",
    "engagement.framework.ansoffPenetrationPos":
      "Existing Products × Existing Markets",
    "engagement.framework.ansoffProductDevPos":
      "New Products × Existing Markets",
    "engagement.framework.ansoffMarketDevPos":
      "Existing Products × New Markets",
    "engagement.framework.ansoffDiversificationPos":
      "New Products × New Markets",
    "engagement.framework.risk": "Risk: {risk}",
    "engagement.framework.riskLow": "Low",
    "engagement.framework.riskMedium": "Medium",
    "engagement.framework.riskHigh": "High",
    "engagement.framework.sipocTitle": "SIPOC Process Map",
    "engagement.framework.sipocDesc":
      "Map Suppliers → Inputs → Process → Outputs → Customers",
    "engagement.framework.sipocSuppliers": "Suppliers",
    "engagement.framework.sipocInputs": "Inputs",
    "engagement.framework.sipocProcess": "Process",
    "engagement.framework.sipocOutputs": "Outputs",
    "engagement.framework.sipocCustomers": "Customers",
    "engagement.framework.addProcessRow": "Add Process Row",
    "engagement.framework.valueChainTitle": "Porter Value Chain",
    "engagement.framework.valueChainDesc":
      "Map primary and support activities to identify cost/differentiation advantages",
    "engagement.framework.supportActivities": "Support Activities",
    "engagement.framework.primaryActivitiesMargin":
      "Primary Activities → Margin",
    "engagement.framework.costPercent": "Cost: {value}%",
    "engagement.framework.diff": "Diff: {value}",
    "engagement.framework.margin": "Margin",
    "engagement.framework.rootCauseTitle": "Root Cause Analysis",
    "engagement.framework.fiveWhys": "5 Whys",
    "engagement.framework.ishikawa": "Ishikawa (Fishbone)",
    "engagement.framework.whyNumber": "Why #{number}",
    "engagement.framework.whyRootCause": " — Root Cause",
    "engagement.framework.addWhy": "Add Why",
    "engagement.framework.problemLabel": "Problem: {problem}",
    "engagement.framework.emptyTitle": "Generate {name}",
    "engagement.framework.emptyDesc":
      "Click the Generate button above to have AI analyze your engagement and populate this framework, or use Generate All to run all 8 at once.",
    "engagement.visual.includesEstimates":
      "Includes estimates — no source attached",
    "engagement.visual.stars": "Stars",
    "engagement.visual.questionMarks": "Question marks",
    "engagement.visual.cashCows": "Cash cows",
    "engagement.visual.dogs": "Dogs",
    "engagement.visual.bubbleTitle":
      "{name}: growth {growth}%, share {share}%{quadrant}",
    "engagement.visual.bubbleCaption":
      "Bubble size = revenue. Right = higher relative share, up = faster growth.",
    "engagement.visual.nothingYet": "Nothing yet",
    "engagement.visual.percentOfCost": "{value}% of cost",
    "engagement.visual.supportActivities": "Support activities: {items}",
    "engagement.visual.titleBcg": "Portfolio: growth vs relative share (BCG)",
    "engagement.visual.titlePorter":
      "Competitive forces squeeze margins (Porter)",
    "engagement.visual.titleSwot":
      "Where we stand: strengths, weaknesses, opportunities, threats",
    "engagement.visual.titleValueChain":
      "Value chain: where cost and differentiation sit",
    "engagement.visual.titleHypotheses": "Hypotheses we are testing",
  },
  fr: {
    "engagement.stage.scope": "Cadrer",
    "engagement.stage.diagnose": "Diagnostiquer",
    "engagement.stage.hypothesize": "Formuler des hypothèses",
    "engagement.stage.analyze": "Analyser",
    "engagement.stage.synthesize": "Synthétiser",
    "engagement.stage.communicate": "Communiquer",
    "engagement.stage.export": "Exporter",
    "engagement.framework.porter5": "5 forces de Porter",
    "engagement.framework.porterFiveForces": "Les 5 forces de Porter",
    "engagement.framework.bcgMatrix": "Matrice BCG",
    "engagement.framework.ansoffMatrix": "Matrice d'Ansoff",
    "engagement.framework.valueChain": "Chaîne de valeur",
    "engagement.framework.rootCause": "Cause racine",
    "engagement.autopilot": "Pilote automatique",
    "engagement.page.loading": "Chargement de la mission",
    "engagement.page.noAccessTitle": "Vous n'avez pas accès à cette mission",
    "engagement.page.noAccessBody":
      "Cette mission n'est pas partagée avec le compte connecté ({email}). Si vous avez été invité, connectez-vous avec l'adresse e-mail exacte de l'invitation, ou demandez au propriétaire d'inviter cette adresse.",
    "engagement.page.noAccessUnknownEmail": "e-mail inconnu",
    "engagement.page.switchAccount": "Se déconnecter et changer de compte",
    "engagement.page.backToDashboard": "Retour au tableau de bord",
    "engagement.page.sharedRole": "Partagé · {role}",
    "engagement.page.versions": "Versions",
    "engagement.page.versionHistory": "Historique des versions",
    "engagement.page.versionHistoryDesc":
      "Enregistrez des instantanés de votre mission et restaurez les versions précédentes.",
    "engagement.page.versionLabelPlaceholder":
      "Libellé de la version (optionnel)",
    "engagement.page.noVersions":
      "Aucune version enregistrée pour le moment. Enregistrez un instantané pour suivre votre avancement.",
    "engagement.page.restoreConfirm":
      "Restaurer « {label} » ? Les modifications non enregistrées seront remplacées.",
    "engagement.page.viewerNotice":
      "Vous consultez cette mission en lecture seule. Vous pouvez parcourir chaque étape et exporter le deck ; demandez l'accès Éditeur au propriétaire pour apporter des modifications.",
    "engagement.page.commenterNotice":
      "Vous pouvez consulter, exporter et discuter dans cette mission. Demandez l'accès Éditeur au propriétaire pour modifier le travail ou lancer une génération.",
    "engagement.page.progress": "Avancement",
    "engagement.page.stageAria": "Étape {stage}",
    "engagement.page.stageCheckpointAria": "Étape {stage}, point de validation",
    "engagement.page.frameworksCompleted": "{done}/8 cadres terminés",
    "engagement.page.frameworksGenerating":
      " · {count} en cours de génération…",
    "engagement.page.openConsultant": "Ouvrir le consultant stratégique IA",
    "engagement.page.openConsultantChat":
      "Ouvrir la discussion avec le consultant stratégique IA",
    "engagement.page.approveCheckpointBefore":
      "Validez le point de validation de l'étape {stage} avant de continuer.",
    "engagement.page.couldNotReturn":
      "Impossible de revenir à l'étape qui nécessite une validation.",
    "engagement.page.couldNotChangeStage":
      "Impossible de changer l'étape de la mission.",
    "engagement.checkpoint.approving": "Validation en cours…",
    "engagement.checkpoint.approved": "Point de validation validé",
    "engagement.checkpoint.approveAndContinue":
      "Valider le point de validation et continuer",
    "engagement.checkpoint.couldNotApprove":
      "Impossible de valider le point de validation.",
    "engagement.problem.reformulationFailed": "La reformulation a échoué.",
    "engagement.problem.couldNotPrepareQuestions":
      "Impossible de préparer les questions.",
    "engagement.problem.couldNotConfirm": "Impossible de confirmer.",
    "engagement.scoping.title": "Cadrage du problème - cadre SCQA",
    "engagement.scoping.descInput":
      "Décrivez votre problème avec des mots simples. L'IA le structurera selon le cadre SCQA.",
    "engagement.scoping.descReview":
      "Relisez le SCQA déduit par l'IA ci-dessous. Modifiez chaque champ avant de valider.",
    "engagement.scoping.describe": "Décrivez votre problème ou votre idée",
    "engagement.scoping.placeholder":
      "Ex. : « Notre CRM SaaS B2B a progressé de 20 % sur un an, mais un concurrent a lancé une IA à moitié prix. Nous perdons des contrats grands comptes. »",
    "engagement.scoping.analyzing": "Analyse par l'IA en cours…",
    "engagement.scoping.infer": "Déduire le SCQA avec l'IA",
    "engagement.scoping.enterManually": "Saisir manuellement",
    "engagement.scoping.fillDirectly":
      "Remplissez directement les champs SCQA.",
    "engagement.scoping.orAi": "Ou utiliser la déduction par l'IA",
    "engagement.scoping.originalProblem": "Votre problème initial :",
    "engagement.scoping.aiInferred":
      "Structure SCQA déduite par l'IA. Modifiez chaque champ si nécessaire.",
    "engagement.scoping.checkpoint":
      "Point de validation : validez le cadrage du problème avant de continuer",
    "engagement.scoping.approveCheckpoint": "Valider le point de validation",
    "engagement.scoping.couldNotUpdateCheckpoint":
      "Impossible de mettre à jour le point de validation.",
    "engagement.scoping.inferFailed":
      "Impossible de déduire le SCQA. Réessayez ou saisissez-le manuellement.",
    "engagement.scoping.unexpectedError": "Une erreur inattendue est survenue.",
    "engagement.scoping.situation": "Situation",
    "engagement.scoping.complication": "Complication",
    "engagement.scoping.question": "Question",
    "engagement.scoping.answer": "Réponse (hypothèse)",
    "engagement.autopilot.stepClarify": "Clarifier le problème",
    "engagement.autopilot.stepFrame": "Cadrer la décision",
    "engagement.autopilot.stepDiagnose": "Diagnostiquer (8 angles)",
    "engagement.autopilot.stepAgreeTest": "Convenir de ce qu'il faut tester",
    "engagement.autopilot.stepTestPlan": "Plan de test et données manquantes",
    "engagement.autopilot.stepAgreeAnswer": "Convenir de la réponse",
    "engagement.autopilot.stepPartnerReview": "Revue par un associé",
    "engagement.autopilot.stepApproveDeck": "Valider le deck",
    "engagement.autopilot.stepDownload": "Télécharger",
    "engagement.autopilot.somethingWrong": "Une erreur est survenue.",
    "engagement.autopilot.couldNotPrepareInterview":
      "Impossible de préparer les questions de l'interview.",
    "engagement.autopilot.couldNotFrame": "Impossible de cadrer le problème.",
    "engagement.autopilot.couldNotHypothesisTree":
      "Impossible de construire l'arbre d'hypothèses.",
    "engagement.autopilot.couldNotTestPlan":
      "Impossible de construire le plan de test.",
    "engagement.autopilot.couldNotPartnerReview":
      "Impossible de lancer la revue par un associé.",
    "engagement.autopilot.couldNotDeck": "Impossible de construire le deck.",
    "engagement.autopilot.couldNotReformulate":
      "Impossible de reformuler le problème.",
    "engagement.autopilot.couldNotAnswer": "Impossible de rédiger la réponse.",
    "engagement.autopilot.researchFailedNotice":
      "La recherche web n'a pas abouti ({message}) Poursuite sans sources web — vous pouvez réessayer depuis Sources et preuves.",
    "engagement.autopilot.unknownError": "erreur inconnue",
    "engagement.autopilot.analysesFailed":
      "{failed} analyses sur 8 ont échoué. Relancez-les ci-dessous, ou continuez avec les {succeeded} qui ont réussi.",
    "engagement.autopilot.researchFirst": "Rechercher d'abord sur le web",
    "engagement.autopilot.researchDone":
      "La recherche web a déjà été effectuée pour cette mission — les sources sont jointes ci-dessous.",
    "engagement.autopilot.researchDesc":
      "Avant le diagnostic, le pilote automatique recherche sur le web (Tavily) et joint des sources pour que les affirmations puissent être citées. Cela consomme des crédits de recherche Tavily.",
    "engagement.autopilot.researchNotConfigured":
      "La recherche web n'est pas configurée sur ce déploiement ; le pilote automatique utilisera uniquement les sources que vous joignez.",
    "engagement.autopilot.editFirst": "Modifier d'abord",
    "engagement.autopilot.desc":
      "Décrivez la décision, validez chaque point de validation, téléchargez le deck. Vous pouvez passer aux étapes manuelles à tout moment — rien n'est perdu.",
    "engagement.autopilot.close": "Fermer le pilote automatique",
    "engagement.autopilot.turnOff":
      "Désactiver le pilote automatique (les étapes manuelles restent disponibles)",
    "engagement.autopilot.retry": "Réessayer",
    "engagement.autopilot.describeDecision":
      "Décrivez votre décision ou votre problème",
    "engagement.autopilot.problemPlaceholder":
      "Ex. : la croissance stagne depuis deux trimestres. Faut-il baisser les prix, lancer une offre moins chère, ou miser davantage sur les grands comptes ?",
    "engagement.autopilot.reformulating":
      "Reformulation de votre problème en cours…",
    "engagement.autopilot.start": "Démarrer le pilote automatique",
    "engagement.autopilot.framedTitle":
      "Voici comment nous l'avons cadré — cela vous semble-t-il juste ?",
    "engagement.autopilot.whereYouAre": "Où vous en êtes",
    "engagement.autopilot.whatChanged": "Ce qui a changé",
    "engagement.autopilot.theDecision": "La décision",
    "engagement.autopilot.firstHypothesis": "Notre première hypothèse",
    "engagement.autopilot.looksRight": "C'est juste — lancer le diagnostic",
    "engagement.autopilot.researching": "Recherche sur le web en cours…",
    "engagement.autopilot.diagnosing":
      "Diagnostic sous 8 angles ({done}/8 terminés{running})",
    "engagement.autopilot.diagnosingRunning": ", {count} en cours",
    "engagement.autopilot.frameworkFailedAgain": "{name} a de nouveau échoué.",
    "engagement.autopilot.generationInProgress":
      "La génération est déjà en cours — elle se mettra à jour ici à mesure que chaque analyse arrive.",
    "engagement.autopilot.resumeIncomplete":
      "Reprendre les analyses incomplètes",
    "engagement.autopilot.continueWithAnalyses":
      "Continuer avec {count} analyses terminées",
    "engagement.autopilot.buildingHypotheses":
      "Construction des hypothèses qui valent la peine d'être testées…",
    "engagement.autopilot.buildingTestPlan":
      "Construction de votre plan de test et repérage des données manquantes…",
    "engagement.autopilot.buildingDeck": "Construction de votre deck…",
    "engagement.autopilot.hypothesesTitle":
      "Voici les hypothèses que nous testerions. Êtes-vous d'accord ?",
    "engagement.autopilot.agreeTestPlan":
      "D'accord — construire le plan de test",
    "engagement.autopilot.testPlanReady":
      "Votre plan de test est prêt. Avant de rédiger la réponse, voici ce que nous ne savons pas encore :",
    "engagement.autopilot.noDataGaps":
      "Aucune donnée manquante majeure signalée. Vous pouvez ajouter des preuves à l'étape Analyser, ou continuer et valider plus tard.",
    "engagement.autopilot.continueWriteAnswer":
      "Continuer — rédiger la réponse",
    "engagement.autopilot.answerTitle":
      "Voici la réponse en une phrase — tient-elle la route ?",
    "engagement.autopilot.yesBuildDeck": "Oui — construire le deck",
    "engagement.autopilot.reviewCouldNotRun":
      "La revue par un associé n'a pas pu être effectuée. Vous pouvez quand même passer à la validation du deck, ou réessayer.",
    "engagement.autopilot.continueAnyway":
      "Continuer quand même — valider le deck",
    "engagement.autopilot.deckReadyApprove":
      "Votre deck est prêt ({count} slides). Le valider pour l'export ?",
    "engagement.autopilot.approveDeck": "Valider le deck",
    "engagement.autopilot.deckReady": "Votre deck est prêt",
    "engagement.autopilot.theAnswer": "La réponse : ",
    "engagement.autopilot.topDataGaps":
      "Principales données manquantes à valider avant d'agir :",
    "engagement.autopilot.goToDownload": "Aller au téléchargement (PowerPoint)",
    "engagement.share.roleViewer": "Lecteur — consulter et exporter uniquement",
    "engagement.share.roleCommenter":
      "Commentateur — consulter, exporter et discuter",
    "engagement.share.roleEditor": "Éditeur — modifier et générer aussi",
    "engagement.share.invited":
      "{email} a été invité avec le rôle {role}. Envoyez-lui le lien ci-dessous — l'accès commence lorsqu'il se connecte avec cette adresse e-mail.",
    "engagement.share.couldNotInvite": "Impossible d'envoyer l'invitation.",
    "engagement.share.linkCopied":
      "Lien copié. Envoyez-le aux personnes que vous avez invitées.",
    "engagement.share.couldNotCopy":
      "Impossible de copier — copiez le lien manuellement ci-dessous.",
    "engagement.share.title": "Partager cette mission",
    "engagement.share.desc":
      "Invitez votre cofondateur, un membre du conseil ou un conseiller. L'accès commence lorsque la personne se connecte avec l'adresse e-mail invitée.",
    "engagement.share.emailPlaceholder": "nom@entreprise.com",
    "engagement.share.invite": "Inviter",
    "engagement.share.copyLink": "Copier le lien",
    "engagement.share.linkShare": "Partage par lien",
    "engagement.share.couldNotChangeRole": "Impossible de changer le rôle.",
    "engagement.share.roleFor": "Rôle pour {email}",
    "engagement.share.shareFallback": "partage",
    "engagement.share.revoke": "Révoquer l'accès",
    "engagement.share.couldNotRevoke": "Impossible de révoquer l'accès.",
    "engagement.share.nobodyElse": "Personne d'autre n'a encore accès.",
    "engagement.share.emailNotConfigured":
      "Les e-mails d'invitation ne sont pas encore configurés — copiez le lien et envoyez-le vous-même.",
    "engagement.share.emailSent": "E-mail d'invitation envoyé à {email}.",
    "engagement.share.emailFailed":
      "Invitation enregistrée, mais l'e-mail n'a pas pu être envoyé — copiez le lien.",
    "engagement.share.resend": "Renvoyer l'e-mail d'invitation",
    "engagement.share.statusSent": "E-mail envoyé",
    "engagement.share.statusFailed": "Échec e-mail",
    "engagement.hypothesis.statusOpen": "Ouverte",
    "engagement.hypothesis.statusTesting": "En test",
    "engagement.hypothesis.statusConfirmed": "Confirmée",
    "engagement.hypothesis.statusRejected": "Rejetée",
    "engagement.hypothesis.couldNotSaveStatus":
      "Impossible d'enregistrer le statut de l'hypothèse : {message}",
    "engagement.hypothesis.unknownSaveError":
      "Erreur d'enregistrement inconnue.",
    "engagement.hypothesis.title": "Arbre d'hypothèses",
    "engagement.hypothesis.desc":
      "Structurez les hypothèses de façon hiérarchique — chacune doit être testable et MECE",
    "engagement.hypothesis.frameworksReady": "{count} cadre(s) prêt(s)",
    "engagement.hypothesis.generate": "Générer l'arbre d'hypothèses",
    "engagement.hypothesis.regenerate": "Régénérer l'arbre d'hypothèses",
    "engagement.hypothesis.treeView": "Vue en arbre",
    "engagement.hypothesis.listView": "Vue en liste",
    "engagement.hypothesis.meceCoverage": "Couverture MECE",
    "engagement.hypothesis.testedCount":
      "{percent} % ({tested}/{total} testées)",
    "engagement.hypothesis.strategicQuestion":
      "{company} — Question stratégique",
    "engagement.hypothesis.enterPlaceholder": "Saisissez l'hypothèse…",
    "engagement.hypothesis.priority": "Priorité",
    "engagement.hypothesis.priorityHigh": "Élevée",
    "engagement.hypothesis.priorityMedium": "Moyenne",
    "engagement.hypothesis.priorityLow": "Faible",
    "engagement.hypothesis.evidencePlaceholder": "Preuves / notes…",
    "engagement.hypothesis.subPlaceholder": "Sous-hypothèse…",
    "engagement.hypothesis.subHypothesis": "Sous-hypothèse",
    "engagement.hypothesis.add": "Ajouter une hypothèse",
    "engagement.hypothesis.checkpoint":
      "Point de validation : validez l'arbre d'hypothèses avant l'analyse",
    "engagement.analysis.methodDescriptive": "Descriptive",
    "engagement.analysis.methodDescriptiveDesc":
      "Résumer ce que montrent les données",
    "engagement.analysis.methodComparative": "Comparative",
    "engagement.analysis.methodComparativeDesc":
      "Comparer aux pairs et à l'historique",
    "engagement.analysis.methodCausal": "Causale",
    "engagement.analysis.methodCausalDesc":
      "Tester les relations de cause à effet",
    "engagement.analysis.methodForecasting": "Prévisionnelle",
    "engagement.analysis.methodForecastingDesc":
      "Projeter les résultats futurs",
    "engagement.analysis.methodQualitative": "Qualitative",
    "engagement.analysis.methodQualitativeDesc":
      "Entretiens d'experts et enquêtes",
    "engagement.analysis.title": "Analyse",
    "engagement.analysis.desc":
      "Générez des tests concrets pour vos hypothèses à partir des preuves disponibles dans les cadres",
    "engagement.analysis.generating": "Génération de l'analyse en cours…",
    "engagement.analysis.updateWithInputs":
      "Mettre à jour l'analyse avec les informations enregistrées",
    "engagement.analysis.generate": "Générer l'analyse",
    "engagement.analysis.saveEachFirst":
      "Enregistrez chaque réponse avant de mettre à jour l'analyse.",
    "engagement.analysis.couldNotSaveGap":
      "Impossible d'enregistrer les informations pour cette donnée manquante.",
    "engagement.analysis.couldNotGenerate": "Impossible de générer l'analyse.",
    "engagement.report.criteriaDefined": "Critères de décision définis",
    "engagement.report.criteriaNeeded": "Critères de décision à définir",
    "engagement.report.method": "Méthode d'analyse",
    "engagement.report.metrics": "Indicateurs de décision",
    "engagement.report.dataToGather": "Données à recueillir",
    "engagement.report.executionSteps": "Étapes d'exécution",
    "engagement.report.supports": "Confirme l'hypothèse",
    "engagement.report.rejects": "Infirme l'hypothèse",
    "engagement.report.closeGap": "Combler cette donnée manquante",
    "engagement.report.addEvidence": "Ajouter des preuves ou du contexte",
    "engagement.report.savedToEngagement": "Enregistré dans cette mission",
    "engagement.report.unsavedChanges": "Modifications non enregistrées",
    "engagement.report.noGapFlagged":
      "Aucune donnée manquante précise n'a été signalée. Ajoutez toute preuve ou tout contexte susceptible de renforcer ce test.",
    "engagement.report.whatCanYouProvide":
      "Quelles informations pouvez-vous fournir ?",
    "engagement.report.gapPlaceholder":
      "Ajoutez les chiffres connus, des preuves, des sources ou du contexte…",
    "engagement.report.savedNote":
      "Enregistré avec cette mission et utilisé lorsque vous mettez à jour l'analyse.",
    "engagement.report.updateResponse": "Mettre à jour la réponse",
    "engagement.report.saveResponse": "Enregistrer la réponse",
    "engagement.report.strategicAnalysis": "Analyse stratégique",
    "engagement.report.checkpointReady":
      "Point de validation · Analyse prête pour la décision",
    "engagement.report.testPlan": "Plan de test stratégique",
    "engagement.report.desc":
      "Une séquence concrète de tests, de preuves à recueillir et de seuils pour décider si chaque hypothèse tient.",
    "engagement.report.tests": "tests",
    "engagement.report.decisionReady": "prêts pour la décision",
    "engagement.report.recommendedSequence": "Séquence recommandée",
    "engagement.report.viewComplete": "Voir l'analyse générée complète",
    "engagement.synthesis.couldNotGenerate":
      "Impossible de générer la synthèse.",
    "engagement.synthesis.title": "Synthèse — principe de la pyramide",
    "engagement.synthesis.desc":
      "Structurez le récit : idée directrice → axes principaux → preuves à l'appui",
    "engagement.synthesis.generating": "Génération de la synthèse en cours…",
    "engagement.synthesis.generate": "Générer la synthèse",
    "engagement.synthesis.governingThought": "Idée directrice",
    "engagement.synthesis.governingPlaceholder":
      "Saisissez votre idée directrice — la réponse en une phrase à la question stratégique…",
    "engagement.synthesis.keyLine": "Axe principal {number}",
    "engagement.synthesis.supportingPlaceholder": "Argument à l'appui…",
    "engagement.synthesis.evidenceLinked":
      "Les preuves seront reliées depuis vos analyses",
    "engagement.synthesis.checkpoint":
      "Point de validation : validez la structure en pyramide avant de construire les slides",
    "engagement.communication.couldNotSaveSlides":
      "Impossible d'enregistrer les modifications des slides.",
    "engagement.communication.couldNotGenerateSlides":
      "Impossible de générer les slides.",
    "engagement.communication.title": "Communication — création des slides",
    "engagement.communication.desc":
      "Construisez le deck selon les règles des slides de conseil : titre d'action ≤ 14 mots + corps + sources",
    "engagement.communication.generatingSlides":
      "Génération des slides en cours…",
    "engagement.communication.regenerateDeck": "Régénérer le deck",
    "engagement.communication.generateDeck": "Générer le deck",
    "engagement.communication.savingSlides":
      "Enregistrement des modifications des slides en cours…",
    "engagement.communication.slidesSaved":
      "Modifications des slides enregistrées",
    "engagement.communication.slidesUnsaved":
      "Modifications des slides non enregistrées",
    "engagement.communication.slideNumber": "Slide {number}",
    "engagement.communication.actionTitlePlaceholder":
      "Titre d'action (14 mots maximum)",
    "engagement.communication.bodyPlaceholder": "Preuves et points à l'appui",
    "engagement.communication.sourcesPlaceholder": "Sources (une par ligne)",
    "engagement.communication.checkpoint":
      "Point de validation : validez le deck final avant l'export",
    "engagement.framework.generateAll": "Tout générer",
    "engagement.framework.autoPilot": "Pilote automatique",
    "engagement.framework.autoPilotRunning": "Pilote automatique en cours…",
    "engagement.framework.autoPilotTitle":
      "Pilote automatique : générer tous les cadres + synthèse IA",
    "engagement.framework.synthesisPrompt":
      "À partir de tous les cadres que vous venez d'analyser, fournissez une synthèse des 5 principaux enseignements stratégiques, des risques clés et des prochaines étapes recommandées. Soyez précis et concret.",
    "engagement.framework.regenerateNamed": "Régénérer {name}",
    "engagement.framework.generateNamed": "Générer {name}",
    "engagement.framework.generateWithAi": "Générer avec l'IA",
    "engagement.framework.generationFailed": "Échec de la génération : {error}",
    "engagement.framework.unknownError": "Erreur inconnue",
    "engagement.framework.generatingBanner":
      "L'IA génère cette analyse… Cela peut prendre 15 à 30 secondes.",
    "engagement.framework.removeItem": "Retirer l'élément",
    "engagement.framework.addItemPlaceholder": "Ajouter un élément…",
    "engagement.framework.swotTitle": "Analyse SWOT",
    "engagement.framework.swotDesc":
      "Forces, faiblesses, opportunités, menaces — tous les éléments doivent être MECE",
    "engagement.framework.strengths": "Forces",
    "engagement.framework.weaknesses": "Faiblesses",
    "engagement.framework.opportunities": "Opportunités",
    "engagement.framework.threats": "Menaces",
    "engagement.framework.pestelTitle": "Analyse PESTEL",
    "engagement.framework.pestelDesc":
      "Facteurs politiques, économiques, sociaux, technologiques, environnementaux et juridiques",
    "engagement.framework.pestelPolitical": "Politique",
    "engagement.framework.pestelEconomic": "Économique",
    "engagement.framework.pestelSocial": "Social",
    "engagement.framework.pestelTechnological": "Technologique",
    "engagement.framework.pestelEnvironmental": "Environnemental",
    "engagement.framework.pestelLegal": "Juridique",
    "engagement.framework.porterDesc":
      "Évaluez l'attractivité du secteur à travers 5 forces concurrentielles",
    "engagement.framework.intensity": "Intensité :",
    "engagement.framework.overallAttractiveness":
      "Attractivité globale du secteur :",
    "engagement.framework.attractive": "Attractif",
    "engagement.framework.moderate": "Modéré",
    "engagement.framework.challenging": "Difficile",
    "engagement.framework.notAvailable": "N/D",
    "engagement.framework.averageIntensity": "— Intensité moyenne : {value}/5",
    "engagement.framework.forceRivalry": "Rivalité concurrentielle",
    "engagement.framework.forceNewEntrants": "Menace des nouveaux entrants",
    "engagement.framework.forceBuyers": "Pouvoir de négociation des acheteurs",
    "engagement.framework.forceSuppliers":
      "Pouvoir de négociation des fournisseurs",
    "engagement.framework.forceSubstitutes":
      "Menace des produits de substitution",
    "engagement.framework.bcgTitle": "Matrice croissance-part de marché BCG",
    "engagement.framework.bcgDesc":
      "Classez les unités d'activité selon la croissance du marché et la part de marché relative",
    "engagement.framework.bcgStar": "Étoile",
    "engagement.framework.bcgCashCow": "Vache à lait",
    "engagement.framework.bcgQuestionMark": "Dilemme",
    "engagement.framework.bcgDog": "Poids mort",
    "engagement.framework.bcgQuestionMarksHeading":
      "Dilemmes — forte croissance / faible part",
    "engagement.framework.bcgStarsHeading":
      "Étoiles — forte croissance / forte part",
    "engagement.framework.bcgDogsHeading":
      "Poids morts — faible croissance / faible part",
    "engagement.framework.bcgCashCowsHeading":
      "Vaches à lait — faible croissance / forte part",
    "engagement.framework.productBu": "Produit / unité",
    "engagement.framework.growthPercent": "Croissance %",
    "engagement.framework.relativeSharePercent": "Part relative %",
    "engagement.framework.revenue": "Chiffre d'affaires (M$)",
    "engagement.framework.quadrant": "Quadrant",
    "engagement.framework.percentValue": "{value} %",
    "engagement.framework.revenueValue": "{value} M$",
    "engagement.framework.ansoffTitle": "Matrice de croissance d'Ansoff",
    "engagement.framework.ansoffDesc":
      "Cartographiez les stratégies de croissance selon les combinaisons produit-marché",
    "engagement.framework.ansoffPenetration": "Pénétration de marché",
    "engagement.framework.ansoffProductDev": "Développement de produits",
    "engagement.framework.ansoffMarketDev": "Développement de marchés",
    "engagement.framework.ansoffDiversification": "Diversification",
    "engagement.framework.ansoffPenetrationPos":
      "Produits existants × marchés existants",
    "engagement.framework.ansoffProductDevPos":
      "Nouveaux produits × marchés existants",
    "engagement.framework.ansoffMarketDevPos":
      "Produits existants × nouveaux marchés",
    "engagement.framework.ansoffDiversificationPos":
      "Nouveaux produits × nouveaux marchés",
    "engagement.framework.risk": "Risque : {risk}",
    "engagement.framework.riskLow": "Faible",
    "engagement.framework.riskMedium": "Moyen",
    "engagement.framework.riskHigh": "Élevé",
    "engagement.framework.sipocTitle": "Cartographie de processus SIPOC",
    "engagement.framework.sipocDesc":
      "Cartographiez Fournisseurs → Entrées → Processus → Sorties → Clients",
    "engagement.framework.sipocSuppliers": "Fournisseurs",
    "engagement.framework.sipocInputs": "Entrées",
    "engagement.framework.sipocProcess": "Processus",
    "engagement.framework.sipocOutputs": "Sorties",
    "engagement.framework.sipocCustomers": "Clients",
    "engagement.framework.addProcessRow": "Ajouter une ligne de processus",
    "engagement.framework.valueChainTitle": "Chaîne de valeur de Porter",
    "engagement.framework.valueChainDesc":
      "Cartographiez les activités principales et de soutien pour repérer les avantages en coût et en différenciation",
    "engagement.framework.supportActivities": "Activités de soutien",
    "engagement.framework.primaryActivitiesMargin":
      "Activités principales → marge",
    "engagement.framework.costPercent": "Coût : {value} %",
    "engagement.framework.diff": "Diff. : {value}",
    "engagement.framework.margin": "Marge",
    "engagement.framework.rootCauseTitle": "Analyse des causes racines",
    "engagement.framework.fiveWhys": "5 pourquoi",
    "engagement.framework.ishikawa": "Ishikawa (arête de poisson)",
    "engagement.framework.whyNumber": "Pourquoi n° {number}",
    "engagement.framework.whyRootCause": " — cause racine",
    "engagement.framework.addWhy": "Ajouter un pourquoi",
    "engagement.framework.problemLabel": "Problème : {problem}",
    "engagement.framework.emptyTitle": "Générer {name}",
    "engagement.framework.emptyDesc":
      "Cliquez sur le bouton Générer ci-dessus pour que l'IA analyse votre mission et remplisse ce cadre, ou utilisez Tout générer pour lancer les 8 à la fois.",
    "engagement.visual.includesEstimates":
      "Comprend des estimations — aucune source jointe",
    "engagement.visual.stars": "Étoiles",
    "engagement.visual.questionMarks": "Dilemmes",
    "engagement.visual.cashCows": "Vaches à lait",
    "engagement.visual.dogs": "Poids morts",
    "engagement.visual.bubbleTitle":
      "{name} : croissance {growth} %, part {share} %{quadrant}",
    "engagement.visual.bubbleCaption":
      "La taille de la bulle = chiffre d'affaires. À droite = part relative plus élevée, en haut = croissance plus rapide.",
    "engagement.visual.nothingYet": "Rien pour le moment",
    "engagement.visual.percentOfCost": "{value} % du coût",
    "engagement.visual.supportActivities": "Activités de soutien : {items}",
    "engagement.visual.titleBcg":
      "Portefeuille : croissance et part relative (BCG)",
    "engagement.visual.titlePorter":
      "Les forces concurrentielles compriment les marges (Porter)",
    "engagement.visual.titleSwot":
      "Où nous en sommes : forces, faiblesses, opportunités, menaces",
    "engagement.visual.titleValueChain":
      "Chaîne de valeur : où se situent le coût et la différenciation",
    "engagement.visual.titleHypotheses": "Hypothèses que nous testons",
  },
} as const;
