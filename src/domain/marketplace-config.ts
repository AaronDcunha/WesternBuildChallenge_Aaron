/** Catalog validation settings. The financial engine also uses the listing amount ceiling. */
export const catalogConfig = {
  maxListingAmountUsd: Number.MAX_SAFE_INTEGER,
  maxBathCount: Number.MAX_SAFE_INTEGER,
  yearBuilt: { min: 1000, max: 9999 },
} as const;

export const shortlistConfig = { minCompared: 2, maxCompared: 3 } as const;

export const browseConfig = { pageSize: 25 } as const;

/** Screening settings. Rates are decimal fractions, and amounts are in USD. */
export const financeConfig = {
  assumptionLimits: {
    buyerClosingRate: { min: 0, max: 1 },
    // Keep the exclusive ceiling at or below 1 so break-even has a positive denominator.
    sellerTransactionRate: { min: 0, maxExclusive: 1 },
    monthlyCarryingCostUsd: { min: 0, max: 1_000_000 },
    flipDurationMonths: { min: 1, max: 120 },
    // Vacancy is a share of scheduled rent and must stay between 0 and 1.
    vacancyRate: { min: 0, max: 1 },
    operatingExpenseRate: { min: 0, max: Number.MAX_SAFE_INTEGER },
  },

  defaultAssumptions: {
    buyerClosingRate: 0.03,
    sellerTransactionRate: 0.06,
    monthlyCarryingCostUsd: 750,
    flipDurationMonths: 6,
    vacancyRate: 0.05,
    operatingExpenseRate: 0.35,
  },

  scenarioMultipliers: {
    base: { repairs: 1, resale: 1, rent: 1 },
    'repairs-plus-20': { repairs: 1.2, resale: 1, rent: 1 },
    downside: { repairs: 1.2, resale: 0.95, rent: 0.9 },
  },
} as const;
