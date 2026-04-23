import { z } from "zod";
import { prisma, AgentName, ApprovalKind, OpportunitySource } from "@salvagehire/db";
import type { AgentDefinition, Tool } from "../types.js";

// Stubbed vendor feeds — replace with real Copart UK / IAA / eBay Motors APIs,
// and with compliant scrapers for sources that permit it (check each site's ToS).
async function fetchVendorFeed(source: OpportunitySource): Promise<{
  listingUrl: string; make: string; model: string; year: number; mileage: number; priceHintPence: number; damageCategory: string;
}[]> {
  return [
    { listingUrl: `https://example.test/${source.toLowerCase()}/1`, make: "Ford", model: "Focus", year: 2019, mileage: 72_000, priceHintPence: 340_000, damageCategory: "Cat N" },
    { listingUrl: `https://example.test/${source.toLowerCase()}/2`, make: "Vauxhall", model: "Corsa", year: 2020, mileage: 58_000, priceHintPence: 295_000, damageCategory: "Cat S" },
  ];
}

const scanMarketplace: Tool = {
  name: "scan_marketplace",
  description: "Pull the latest listings from a vendor feed and score against each active strategy.",
  input_schema: z.object({ source: z.enum(["COPART_UK", "IAA", "EBAY_MOTORS", "AUTOTRADER", "CAR_AND_CLASSIC", "FACEBOOK_MARKETPLACE"]) }),
  handler: async ({ source }) => {
    const strategies = await prisma.procurementStrategy.findMany({ where: { active: true } });
    const listings = await fetchVendorFeed(source as OpportunitySource);
    let created = 0;
    for (const l of listings) {
      for (const s of strategies) {
        if (s.make && s.make !== l.make) continue;
        if (s.model && s.model !== l.model) continue;
        if (s.damageCategory && s.damageCategory !== l.damageCategory) continue;
        if (s.maxMileage && l.mileage > s.maxMileage) continue;
        if (l.priceHintPence > s.maxBidPence) continue;
        const score =
          0.5 +
          0.25 * (1 - l.priceHintPence / s.maxBidPence) +
          0.25 * (1 - (l.mileage / (s.maxMileage ?? 150_000)));
        await prisma.opportunity.create({
          data: {
            strategyId: s.id,
            source: source as OpportunitySource,
            listingUrl: l.listingUrl,
            make: l.make, model: l.model, year: l.year, mileage: l.mileage,
            priceHintPence: l.priceHintPence, damageCategory: l.damageCategory,
            score: Math.min(1, Math.max(0, score)),
          },
        });
        created++;
      }
    }
    return { created };
  },
};

const marketDigest: Tool = {
  name: "build_market_digest",
  description: "Produce a weekly what’s-hot digest: top scored opportunities grouped by make/model.",
  input_schema: z.object({ limit: z.number().default(10) }),
  handler: async ({ limit }) => {
    const rows = await prisma.opportunity.findMany({
      orderBy: { score: "desc" },
      take: limit,
      include: { strategy: true },
    });
    return rows;
  },
};

const postBid: Tool = {
  name: "post_purchase_bid",
  description: "Place a purchase bid against a specific opportunity. Irreversible; gated for operator approval.",
  requiresApproval: ApprovalKind.POST_PURCHASE_BID,
  input_schema: z.object({ opportunityId: z.string(), bidPence: z.number() }),
  handler: async ({ opportunityId, bidPence }) => ({ posted: true, opportunityId, bidPence }),
};

export const procurementAgent: AgentDefinition = {
  name: AgentName.PROCUREMENT,
  systemPrompt: [
    "You are the Procurement Agent.",
    "Scan vendor feeds, score against active strategies, and build a weekly 'what's hot' digest.",
    "Only call post_purchase_bid when the opportunity.score > 0.75 and below the strategy's maxBid; always gated by operator approval.",
  ].join(" "),
  tools: [scanMarketplace, marketDigest, postBid],
};
