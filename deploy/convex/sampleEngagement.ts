/**
 * Pre-written sample engagement shown to new users so they can see a
 * completed journey (scope → deck) without spending AI credits.
 * All figures are illustrative example data, labelled as a sample.
 */

export const SAMPLE_TEMPLATE = "sample";

export const sampleEngagement = {
  company: "Northwind Coffee (sample)",
  industry: "Coffee subscription & cafés",
  question:
    "How do we grow revenue over the next 12 months without opening more cafés?",
  geographies: "France, Belgium",
  competitors: "Local roasters, supermarket own-brand, large coffee chains",
  stage: "export",
  progress: 100,
  template: SAMPLE_TEMPLATE,
  scopingData: JSON.stringify({
    problemDescription:
      "We run 3 profitable cafés and a small coffee subscription. Growth has flattened, rents keep rising, and I don't want to bet the company on opening more locations.",
    situation:
      "Northwind runs 3 cafés and a home coffee subscription with about 1,200 subscribers. The brand is loved locally and repeat purchase is strong.",
    complication:
      "Café growth has flattened while rents and bean costs rise. Opening a fourth café would need most of our cash and add fixed costs we may not recover.",
    question:
      "How do we grow revenue over the next 12 months without opening more cafés?",
    answer:
      "Grow the subscription and sell beans wholesale to offices and restaurants: both use the roastery we already own and add revenue without new leases.",
  }),
  hypothesisData: JSON.stringify([
    {
      id: "H1",
      text: "The subscription can grow profitably with better retention and referrals",
      status: "supported",
      evidence:
        "Subscribers who stay past month 3 rarely cancel; most new subscribers come from café regulars.",
      priority: "high",
      children: [
        {
          id: "H1.1",
          text: "A pause/skip option cuts cancellations more than discounts do",
          status: "supported",
          evidence: "Exit survey: 'too much coffee at home' is the top reason.",
          priority: "high",
        },
        {
          id: "H1.2",
          text: "Café regulars convert when offered a first bag free with a subscription",
          status: "open",
          evidence: "To test in one café for 4 weeks.",
          priority: "medium",
        },
      ],
    },
    {
      id: "H2",
      text: "Wholesale to offices and restaurants uses spare roastery capacity at good margins",
      status: "supported",
      evidence:
        "Roastery runs at roughly 40% of capacity; two restaurants already asked for beans.",
      priority: "high",
      children: [
        {
          id: "H2.1",
          text: "10 wholesale accounts would cover the roastery fixed costs",
          status: "supported",
          evidence:
            "Based on current bean, labour and delivery costs (sample figures).",
          priority: "high",
        },
      ],
    },
    {
      id: "H3",
      text: "A fourth café is the fastest route to growth",
      status: "rejected",
      evidence:
        "Payback over 4 years at current rents; it would consume the cash needed for subscription and wholesale growth.",
      priority: "low",
      children: [],
    },
  ]),
  analysisData: [
    "## What we tested",
    "",
    "**H1 — Subscription retention.** Sample data: monthly churn is highest in months 1–2, and the top cancellation reason is having too much coffee at home. A pause/skip option and a smaller bag size address the cause directly, unlike discounts which train customers to wait for offers.",
    "",
    "**H2 — Wholesale.** The roastery has spare capacity, so each wholesale account adds mostly variable cost (beans, packaging, delivery). At sample prices, about 10 mid-size accounts cover the roastery's fixed costs and every account after that is largely margin.",
    "",
    "**H3 — Fourth café.** Rejected: at current rents the payback is over 4 years and it would use the cash that funds the two faster options.",
    "",
    "## Data gaps to check with real numbers",
    "- 🟡 Actual churn by month and cancellation reasons from the subscription tool.",
    "- 🟡 True roastery capacity and cost per kilo at higher volumes.",
    "- 🟡 Wholesale price points competitors charge local restaurants.",
  ].join("\n"),
  synthesisData: JSON.stringify({
    governingThought:
      "Grow without new leases: fix subscription retention and sell wholesale beans from the roastery we already own.",
    keyLines: [
      "Retention first: a pause/skip option and smaller bags attack the main reason subscribers cancel, which is cheaper than buying new customers.",
      "Wholesale second: spare roastery capacity means roughly 10 office/restaurant accounts cover fixed costs, with margin on every account after that.",
      "No fourth café this year: payback over 4 years at current rents, and it would starve the two faster, cheaper growth options of cash.",
    ],
  }),
  communicationData: JSON.stringify({
    slides: [
      {
        title: "Grow revenue without opening more cafés",
        body: "Recommendation: grow the subscription and wholesale beans using assets we already own. No new leases this year.",
        sources: ["Sample engagement — illustrative figures"],
      },
      {
        title: "Retention is the cheapest growth we have",
        body: "Most cancellations happen early and cite too much coffee at home. Add pause/skip and a smaller bag before spending on acquisition or discounts.",
        sources: ["Sample exit-survey pattern"],
      },
      {
        title: "Wholesale turns spare roastery capacity into margin",
        body: "The roastery runs well below capacity. About 10 mid-size wholesale accounts cover its fixed costs; further accounts are largely margin.",
        sources: ["Sample capacity and cost figures"],
      },
      {
        title: "A fourth café can wait",
        body: "Payback over 4 years at current rents. Revisit once subscription and wholesale cash flow can fund it without betting the company.",
        sources: ["Sample rent and payback estimate"],
      },
      {
        title: "Next 90 days",
        body: "Ship pause/skip, pilot café-to-subscription offers in one café, sign the first 5 wholesale accounts, and review real churn and roastery costs monthly.",
        sources: [],
      },
    ],
  }),
  gatesApproved: JSON.stringify(["G1", "G3", "G4", "G5"]),
};

export const sampleFrameworks: Array<{ framework: string; data: unknown }> = [
  {
    framework: "swot",
    data: {
      strengths: [
        "Loved local brand with loyal café regulars",
        "Own roastery with spare capacity",
        "1,200 subscribers with strong repeat purchase",
      ],
      weaknesses: [
        "Growth depends on 3 rented locations",
        "No pause/skip option, so subscribers cancel instead",
        "Small team, limited sales capacity for wholesale",
      ],
      opportunities: [
        "Offices and restaurants asking for local beans",
        "Convert café regulars into subscribers",
        "Smaller bags and gifting for new segments",
      ],
      threats: [
        "Rising rents and green coffee prices",
        "Supermarket own-brand undercutting on price",
        "Large chains copying the local-roaster story",
      ],
    },
  },
  {
    framework: "pestel",
    data: {
      political: ["Local support for independent businesses"],
      economic: ["Households trade down on café visits but keep home coffee"],
      social: ["Home brewing and quality beans keep growing"],
      technological: ["Subscription tools make pause/skip and referrals easy"],
      environmental: ["Customers ask about sourcing and packaging waste"],
      legal: ["Food labelling and allergen rules for wholesale packs"],
    },
  },
  {
    framework: "porter5",
    data: {
      forces: [
        {
          name: "Competitive Rivalry",
          intensity: 4,
          notes:
            "Many local roasters and chains compete for the same coffee drinkers.",
        },
        {
          name: "Threat of New Entrants",
          intensity: 3,
          notes: "Easy to start roasting small; hard to build a trusted brand.",
        },
        {
          name: "Bargaining Power of Buyers",
          intensity: 3,
          notes:
            "Subscribers can cancel anytime; retention must be earned monthly.",
        },
        {
          name: "Bargaining Power of Suppliers",
          intensity: 4,
          notes: "Green coffee prices are volatile and set globally.",
        },
        {
          name: "Threat of Substitutes",
          intensity: 3,
          notes: "Supermarket beans and capsules are cheaper and convenient.",
        },
      ],
    },
  },
  {
    framework: "bcg",
    data: {
      products: [
        {
          name: "Home subscription",
          growth: 18,
          share: 35,
          revenue: 30,
          quadrant: "star",
        },
        {
          name: "Cafés (3 sites)",
          growth: 2,
          share: 55,
          revenue: 55,
          quadrant: "cash-cow",
        },
        {
          name: "Wholesale beans",
          growth: 25,
          share: 10,
          revenue: 10,
          quadrant: "question-mark",
        },
        {
          name: "Merchandise",
          growth: -4,
          share: 12,
          revenue: 5,
          quadrant: "dog",
        },
      ],
    },
  },
  {
    framework: "ansoff",
    data: {
      cells: [
        {
          label: "Market Penetration",
          risk: "Low",
          strategies: [
            "Pause/skip to cut churn",
            "Referral offer for subscribers",
          ],
        },
        {
          label: "Product Development",
          risk: "Medium",
          strategies: ["Smaller bags", "Gift subscriptions"],
        },
        {
          label: "Market Development",
          risk: "Medium",
          strategies: [
            "Wholesale to offices and restaurants",
            "Sell in neighbouring cities online",
          ],
        },
        {
          label: "Diversification",
          risk: "High",
          strategies: ["Coffee equipment rental (later, if wholesale works)"],
        },
      ],
    },
  },
  {
    framework: "sipoc",
    data: {
      rows: [
        {
          suppliers: "Green coffee importers",
          inputs: "Beans, packaging",
          process: "Roast, pack and ship subscriptions",
          outputs: "Fresh bags delivered on schedule",
          customers: "Home subscribers",
        },
        {
          suppliers: "Green coffee importers",
          inputs: "Beans, bulk packaging",
          process: "Roast and deliver wholesale orders",
          outputs: "Beans plus brewing support",
          customers: "Offices and restaurants",
        },
      ],
    },
  },
  {
    framework: "value_chain",
    data: {
      primary: [
        {
          activity: "Inbound Logistics",
          cost: 30,
          diff: "Medium",
          notes: "Green coffee buying and storage",
        },
        {
          activity: "Operations",
          cost: 20,
          diff: "High",
          notes: "Roasting quality is the brand",
        },
        {
          activity: "Outbound Logistics",
          cost: 10,
          diff: "Medium",
          notes: "Subscription and wholesale delivery",
        },
        {
          activity: "Marketing & Sales",
          cost: 18,
          diff: "High",
          notes: "Cafés double as showrooms",
        },
        {
          activity: "Service",
          cost: 7,
          diff: "High",
          notes: "Brewing help keeps subscribers",
        },
      ],
      support: [
        "Founder-led buying",
        "Small roasting team",
        "Subscription software",
        "Local supplier relationships",
      ],
    },
  },
  {
    framework: "root_cause",
    data: {
      problem: "Revenue growth has flattened despite a loved brand",
      whys: [
        "Why? Café sales are flat and subscription growth is slow",
        "Why? Subscribers cancel early and cafés are capacity-limited",
        "Why? No pause/skip option, and only 3 locations",
        "Why? We focused on cafés, not on retention or wholesale",
        "Why? Growth was defined as new locations instead of using existing assets",
      ],
      ishikawa: [
        { name: "Man", items: ["Small team", "No wholesale salesperson"] },
        { name: "Machine", items: ["Roastery under-used"] },
        { name: "Method", items: ["No retention playbook"] },
        { name: "Material", items: ["Bean cost volatility"] },
        { name: "Measurement", items: ["Churn reasons not tracked monthly"] },
        {
          name: "Milieu",
          items: ["Rising rents", "Price-sensitive customers"],
        },
      ],
    },
  },
];
