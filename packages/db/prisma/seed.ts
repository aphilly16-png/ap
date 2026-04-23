import { PrismaClient, Role, HireStatus, RagStatus, FineStatus, AgentName, ApprovalKind, ApprovalStatus, OpportunitySource, ServiceKind } from "@prisma/client";

const prisma = new PrismaClient();

function daysFromNow(d: number): Date {
  const t = new Date();
  t.setDate(t.getDate() + d);
  return t;
}

async function main() {
  await prisma.approval.deleteMany();
  await prisma.agentActivity.deleteMany();
  await prisma.repairInvoice.deleteMany();
  await prisma.serviceEvent.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.fine.deleteMany();
  await prisma.hire.deleteMany();
  await prisma.agreement.deleteMany();
  await prisma.opportunity.deleteMany();
  await prisma.procurementStrategy.deleteMany();
  await prisma.licenceAsset.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.user.deleteMany();

  const owner = await prisma.user.create({
    data: { email: "owner@salvagehire.example", name: "Ops Owner", role: Role.OWNER },
  });
  await prisma.user.create({
    data: { email: "admin@salvagehire.example", name: "Admin User", role: Role.ADMIN },
  });

  const vehicles = await Promise.all([
    prisma.vehicle.create({
      data: {
        vrn: "LS19 ABC", make: "Ford", model: "Focus", year: 2019,
        v5cRef: "12345678901", colour: "Silver",
        motExpiry: daysFromNow(5), taxStatus: "Taxed", taxDueDate: daysFromNow(40),
        mileage: 84_210, rag: RagStatus.AMBER, marketValue: 680_000, salvageValue: 520_000,
      },
    }),
    prisma.vehicle.create({
      data: {
        vrn: "BD71 XYZ", make: "Vauxhall", model: "Corsa", year: 2021,
        v5cRef: "98765432109", colour: "Blue",
        motExpiry: daysFromNow(90), taxStatus: "Taxed", taxDueDate: daysFromNow(120),
        mileage: 42_300, rag: RagStatus.GREEN, marketValue: 910_000, salvageValue: 760_000,
      },
    }),
    prisma.vehicle.create({
      data: {
        vrn: "HK18 OLD", make: "BMW", model: "320d", year: 2018,
        v5cRef: "55577788899", colour: "Black",
        motExpiry: daysFromNow(-3), taxStatus: "SORN", taxDueDate: daysFromNow(-10),
        mileage: 138_900, rag: RagStatus.RED, marketValue: 540_000, salvageValue: 380_000,
      },
    }),
  ]);

  const customers = await Promise.all([
    prisma.customer.create({
      data: {
        fullName: "Aisha Patel",
        dateOfBirth: new Date("1992-04-11"),
        addressLine1: "14 Kirkgate", city: "Leeds", postcode: "LS1 6BY",
        phone: "+447700900111", email: "aisha@example.com",
        consentGivenAt: new Date(), consentSig: "data:image/png;base64,seed",
        ocrConfidence: 0.97, addressMatch: true, livenessScore: 0.93,
        onboardingStatus: "VERIFIED",
        retainUntil: daysFromNow(365 * 6),
      },
    }),
    prisma.customer.create({
      data: {
        fullName: "James O'Neill",
        dateOfBirth: new Date("1988-09-02"),
        addressLine1: "3 Briggate", city: "Leeds", postcode: "LS1 4HB",
        phone: "+447700900222", email: "james@example.com",
        consentGivenAt: new Date(), consentSig: "data:image/png;base64,seed",
        ocrConfidence: 0.72, addressMatch: false, livenessScore: 0.81,
        onboardingStatus: "PENDING_REVIEW",
        retainUntil: daysFromNow(365 * 6),
      },
    }),
  ]);

  const hire1 = await prisma.hire.create({
    data: {
      customerId: customers[0]!.id,
      vehicleId: vehicles[0]!.id,
      startAt: daysFromNow(-2),
      endAt: daysFromNow(5),
      dailyRatePence: 5900,
      status: HireStatus.ACTIVE,
    },
  });

  await prisma.hire.create({
    data: {
      customerId: customers[0]!.id,
      vehicleId: vehicles[1]!.id,
      startAt: daysFromNow(7),
      endAt: daysFromNow(14),
      dailyRatePence: 6400,
      status: HireStatus.DRAFT,
    },
  });

  await prisma.fine.create({
    data: {
      vehicleId: vehicles[0]!.id,
      hireId: hire1.id,
      customerId: customers[0]!.id,
      issuingAuthority: "Leeds City Council",
      pcnNumber: "LE12345678",
      offenceAt: daysFromNow(-1),
      location: "The Headrow, Leeds",
      amountPence: 7000,
      status: FineStatus.TOL_PREPARED,
      scanS3Key: "fines/seed/le12345678.jpg",
      challengeUrl: "https://pcnevidence.leeds.gov.uk/",
    },
  });

  await prisma.serviceEvent.createMany({
    data: [
      { vehicleId: vehicles[0]!.id, kind: ServiceKind.MOT, dueAt: daysFromNow(5), dealer: "Evans Halshaw Ford Leeds", phone: "+441132000000" },
      { vehicleId: vehicles[2]!.id, kind: ServiceKind.MOT, dueAt: daysFromNow(-3), dealer: "Sytner BMW Leeds", phone: "+441133000000" },
    ],
  });

  const strategy = await prisma.procurementStrategy.create({
    data: { name: "Focus/Corsa salvage < £4k", make: "Ford", model: "Focus", maxBidPence: 400_000, damageCategory: "Cat N", maxMileage: 120_000 },
  });

  await prisma.opportunity.createMany({
    data: [
      { strategyId: strategy.id, source: OpportunitySource.COPART_UK, listingUrl: "https://copart.co.uk/lot/seed-1", make: "Ford", model: "Focus", year: 2018, mileage: 92_000, priceHintPence: 320_000, damageCategory: "Cat N", score: 0.88 },
      { strategyId: strategy.id, source: OpportunitySource.EBAY_MOTORS, listingUrl: "https://ebay.co.uk/itm/seed-2", make: "Ford", model: "Focus", year: 2019, mileage: 70_000, priceHintPence: 390_000, damageCategory: "Cat S", score: 0.71 },
    ],
  });

  const pending = await prisma.agentActivity.create({
    data: {
      agent: AgentName.HIRE,
      action: "send_contract",
      summary: "Ready to send hire agreement for Aisha Patel / Vauxhall Corsa (7d).",
      reasoning: "Customer verified, vehicle available, rate matches strategy band.",
      citations: [{ source: "customer.onboardingStatus", snippet: "VERIFIED" }],
      toolInput: { hireId: "(pending)" },
      actorId: owner.id,
    },
  });

  await prisma.approval.create({
    data: {
      kind: ApprovalKind.SEND_CONTRACT,
      status: ApprovalStatus.PENDING,
      activityId: pending.id,
    },
  });

  await prisma.agentActivity.create({
    data: {
      agent: AgentName.FINES,
      action: "match_fine",
      summary: "Matched PCN LE12345678 to hire #" + hire1.id.slice(0, 6) + " (Aisha Patel).",
      reasoning: "Offence timestamp falls inside ACTIVE hire window for LS19 ABC.",
      citations: [
        { source: "fine.ocr", snippet: "PCN LE12345678 · 23/04 13:41 · The Headrow" },
        { source: "hire.window", snippet: "Active: -2d → +5d" },
      ],
      actorId: owner.id,
    },
  });

  console.log("Seeded.");
}

main().finally(() => prisma.$disconnect());
