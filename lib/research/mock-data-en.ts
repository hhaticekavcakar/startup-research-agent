/**
 * DEMO / MOCK DATA (English) — NOT REAL RESEARCH.
 * English version of lib/research/mock-data.ts. Everything here is fictional;
 * all source links point to example.com, a domain reserved for documentation.
 */
import type { Competitor, MarketFinding, MarketResearchResult } from "./types";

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
  },
  {
    id: "demo-competitor-c",
    name: "Demo Competitor C",
    description: "Fictional example: A simple offline-first mobile app for farmers.",
    mainFeatures: ["Works offline", "Local language support", "Simple interface"],
    pricing: null,
    sources: [{ title: "Example source — app store page", url: "https://example.com/demo-rakip-c" }],
    verification: "unverified",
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
