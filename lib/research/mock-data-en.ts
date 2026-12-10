/**
 * DEMO / MOCK DATA (English) — NOT REAL RESEARCH.
 * English version of lib/research/mock-data.ts. Everything here is fictional;
 * all source links point to example.com, a domain reserved for documentation.
 */
import type {
  Competitor,
  GrantResearchResult,
  MarketFinding,
  InterviewQuestion,
  MarketResearchResult,
  SwotAnalysis,
} from "./types";

export const MOCK_COMPETITORS_EN: Competitor[] = [
  {
    id: "demo-competitor-a",
    name: "Demo Competitor A",
    description:
      "Fictional example: A mobile app where users upload photos and problems are detected with image recognition.",
    mainFeatures: ["Automatic detection from photos", "Community forum", "Care reminders"],
    pricing: { model: "freemium", details: "Free basic version, premium monthly subscription (example)" },
    sources: [{ title: "Example source — product page", url: "https://example.com/demo-rakip-a" }],
    verification: "unverified",
    revenue: {
      kind: "reported",
      value: "$1.2 million (example)",
      year: "2025",
      sourceHost: "example.com",
      sources: [{ title: "Example source — press article", url: "https://example.com/demo-rakip-a/ciro" }],
    },
  },
  {
    id: "demo-competitor-b",
    name: "Demo Competitor B",
    description:
      "Fictional example: A B2B platform for enterprise customers that monitors with sensor data and AI.",
    mainFeatures: ["Sensor integration", "Admin dashboard and reporting", "Expert consulting"],
    pricing: { model: "enterprise", details: "Pricing on request (example)" },
    sources: [
      { title: "Example source — company website", url: "https://example.com/demo-rakip-b" },
      { title: "Example source — press release", url: "https://example.com/demo-rakip-b/basin" },
    ],
    verification: "unverified",
    revenue: {
      kind: "estimate",
      value: "$4.5 million (example)",
      year: null,
      sourceHost: "example.com",
      sources: [{ title: "Example source — company data site estimate", url: "https://example.com/demo-rakip-b/tahmin" }],
    },
  },
  {
    id: "demo-competitor-c",
    name: "Demo Competitor C",
    description: "Fictional example: A simple offline-first mobile app for farmers.",
    mainFeatures: ["Works offline", "Local language support", "Simple interface"],
    pricing: null,
    sources: [{ title: "Example source — app store page", url: "https://example.com/demo-rakip-c" }],
    verification: "unverified",
    revenue: null,
  },
];

export const MOCK_GAPS_EN: MarketFinding[] = [
  {
    text: "Fictional example: Demo Competitor A does not work without internet.",
    sources: [{ title: "Example source — product page", url: "https://example.com/demo-rakip-a" }],
  },
  { text: "Fictional example: No competitor offers local language support.", sources: [] },
];

export const MOCK_MISSING_DATA_EN: string[] = [
  "Competitors' market share data (not researched in demo mode)",
  "Pricing information for Demo Competitor C was not found",
  "User reviews and ratings (will be added with real research)",
];

const DEMO_REPORT = { title: "Example source — market report", url: "https://example.com/demo-pazar-raporu" };
const DEMO_SURVEY = { title: "Example source — user survey", url: "https://example.com/demo-anket" };
const DEMO_NEWS = { title: "Example source — industry news", url: "https://example.com/demo-haber" };

export const MOCK_MARKET_EN: MarketResearchResult = {
  status: "partial",
  summary:
    "Fictional example: The information in this section is made up to show the interface and is not real market research.",
  segments: [
    {
      name: "Demo segment: small-scale farmers",
      description: "Fictional example: Producers who work limited land and use smartphones.",
      sources: [DEMO_SURVEY],
    },
    {
      name: "Demo segment: agricultural cooperatives",
      description: "Fictional example: Groups that make bulk technology purchases on behalf of members.",
      sources: [DEMO_REPORT],
    },
  ],
  needs: [
    { text: "Fictional example: Noticing disease at an early stage.", sources: [DEMO_SURVEY] },
    { text: "Fictional example: Tools that work in the local language and offline.", sources: [DEMO_REPORT] },
  ],
  trends: [
    { text: "Fictional example: Growing smartphone use in farming.", sources: [DEMO_NEWS] },
    { text: "Fictional example: Government-backed digital agriculture programs.", sources: [DEMO_REPORT, DEMO_NEWS] },
  ],
  opportunities: [
    { text: "Fictional example: Bulk sales through cooperatives.", sources: [DEMO_REPORT] },
  ],
  barriers: [
    { text: "Fictional example: Weak internet connectivity in villages.", sources: [DEMO_SURVEY] },
    { text: "Fictional example: High customer acquisition cost.", sources: [] },
  ],
  risks: [
    { text: "Fictional example: Farmers' willingness to pay is uncertain.", sources: [DEMO_SURVEY] },
    { text: "Fictional example: A strong competitor offering a free version.", sources: [] },
  ],
  marketSize: [
    {
      value: "Fictional 1.2 billion TRY",
      scope: "Demo scope: Turkey, agricultural mobile apps",
      period: "2024 (fictional)",
      growth: "9% per year (fictional)",
      sources: [DEMO_REPORT],
    },
    {
      value: "Fictional 480 million TRY",
      scope: "Demo scope: Turkey, plant health apps only",
      period: "2023 (fictional)",
      growth: null,
      sources: [DEMO_NEWS],
    },
  ],
  missingData: [
    "No web source was found for 1 finding",
    "No current (2025) market size figure was found (not researched in demo mode)",
  ],
};

/** Fictional grant programs for the demo (see MOCK_GRANT in mock-data.ts). */
const DEMO_CALL = { title: "Example source — funding call", url: "https://example.com/demo-grant-call" };
const DEMO_ACCELERATOR = { title: "Example source — accelerator program", url: "https://example.com/demo-accelerator" };
const DEMO_CONTEST = { title: "Example source — startup competition", url: "https://example.com/demo-competition" };

export const MOCK_GRANT_EN: GrantResearchResult = {
  status: "completed",
  summary:
    "Fictional example: The programs in this section are made up to show the interface; they are not real grants or support programs.",
  programs: [
    {
      name: "Demo Startup Grant",
      provider: "Fictional Development Agency",
      kind: "grant",
      amount: "Fictional €50,000",
      deadline: "Rolling (fictional)",
      eligibility: "Fictional example: Tech startups in their first two years.",
      fit: "Fictional example: The idea is in the digital agriculture area the program supports.",
      possiblyClosed: false,
      sources: [DEMO_CALL],
    },
    {
      name: "Demo Student Accelerator",
      provider: "Fictional University Tech Park",
      kind: "accelerator",
      amount: null,
      deadline: "15 March 2099 (fictional)",
      eligibility: "Fictional example: Teams of undergraduate and graduate students.",
      fit: "Fictional example: It supports student teams with mobile app ideas.",
      possiblyClosed: false,
      sources: [DEMO_ACCELERATOR],
    },
    {
      name: "Demo Innovation Competition",
      provider: "Fictional Technology Foundation",
      kind: "competition",
      amount: "Fictional €10,000 prize",
      deadline: "1 February 2020 (fictional)",
      eligibility: "Fictional example: Early-stage startups.",
      fit: "Fictional example: It has an agritech category.",
      possiblyClosed: true,
      sources: [DEMO_CONTEST],
    },
  ],
  missingData: ["No support amount was found for Demo Student Accelerator (not researched in demo mode)"],
};

/**
 * Fictional SWOT + Opportunity & Risk Matrix for the demo (Week 5). Every
 * item is invented; the sources are the same example.com demo links.
 */
export const MOCK_ANALYSIS_EN: SwotAnalysis = {
  summary:
    "Fictional example: This SWOT and risk matrix are invented to show the interface; they are not a real analysis.",
  strengths: [
    { text: "Fictional example: The idea can offer local-language support that no competitor offers.", sources: [DEMO_SURVEY] },
    { text: "Fictional example: Working offline is an advantage in villages with weak internet.", sources: [DEMO_REPORT] },
  ],
  weaknesses: [
    { text: "Fictional example: Demo Competitor A is already on the market with more features.", sources: [DEMO_REPORT] },
  ],
  opportunities: [
    {
      text: "Fictional example: Smartphone use in farming is growing.",
      sources: [DEMO_NEWS],
      impact: "high",
      likelihood: "high",
      reason: "Fictional example: The source says it is happening now, and it directly affects demand.",
    },
    {
      text: "Fictional example: The idea could apply to public digital farming programs.",
      sources: [DEMO_CALL],
      impact: "medium",
      likelihood: "medium",
      reason: "Fictional example: Support lowers cost but does not decide the idea on its own.",
    },
  ],
  threats: [
    {
      text: "Fictional example: Weak internet in villages may limit use.",
      sources: [DEMO_SURVEY],
      impact: "high",
      likelihood: "medium",
      reason: "Fictional example: The survey describes it as a common problem.",
    },
    {
      text: "Fictional example: It is unclear whether farmers will pay.",
      sources: [DEMO_SURVEY],
      impact: "medium",
      likelihood: "low",
      reason: "Fictional example: The source only mentions it as a possibility.",
    },
  ],
  basedOn: ["competitor", "market", "grant"],
};

/** Deep Analysis demo: pretend search result text of a few demo sources. Fictional. */
export const MOCK_SNIPPETS_EN: Record<string, string> = {
  "https://example.com/demo-rakip-a":
    "Fictional example source text. Demo Competitor A is a mobile app where users upload a photo to detect a problem. The app does not work without internet; there is no offline mode yet. The community forum and care reminders are also in the free version.",
  "https://example.com/demo-anket":
    "Fictional survey summary. Most respondents named noticing disease at an early stage as their main need. Weak internet connectivity in villages makes apps hard to use. Farmers' willingness to pay remained uncertain.",
  "https://example.com/demo-pazar-raporu":
    "Fictional market report. Demand is growing for tools that work in the local language and offline. Bulk sales through cooperatives stand out as the fastest way to reach small growers. Government-backed digital agriculture programs are spreading too.",
  "https://example.com/demo-haber":
    "Fictional industry news. Growing smartphone use in farming is speeding up the adoption of digital tools.",
};

const DEMO_SURVEY_Q = { title: "Example source — user survey", url: "https://example.com/demo-anket" };

/** Deep Analysis demo: customer interview questions. Fictional. */
export const MOCK_INTERVIEW_EN: InterviewQuestion[] = [
  {
    question: "Fictional example: When did you last notice a disease on a plant, and what did you do then?",
    basedOn: "Fictional example: Noticing disease at an early stage.",
    sources: [DEMO_SURVEY_Q],
  },
  {
    question: "Fictional example: Which apps or people do you use today to diagnose a disease?",
    basedOn: "Demo Competitor A: Fictional example: A mobile app where users upload a photo to detect a problem.",
    sources: [{ title: "Example source — product page", url: "https://example.com/demo-rakip-a" }],
  },
  {
    question: "Fictional example: The last time you needed information in a field without internet, how did you solve it?",
    basedOn: "Fictional example: Weak internet connectivity in villages.",
    sources: [DEMO_SURVEY_Q],
  },
  {
    question: "Fictional example: How much did you spend on pesticides and advice last season?",
    basedOn: "Fictional example: Farmers' willingness to pay is uncertain.",
    sources: [DEMO_SURVEY_Q],
  },
  {
    question: "Fictional example: What technology did your cooperative last buy, and who made that decision?",
    basedOn: "Fictional example: Bulk sales through cooperatives.",
    sources: [{ title: "Example source — market report", url: "https://example.com/demo-pazar-raporu" }],
  },
];
