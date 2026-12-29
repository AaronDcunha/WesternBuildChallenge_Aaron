// @vitest-environment node

import { describe, expect, it } from 'vitest';
import {
  defaultFinanceAssumptions,
  financeAssumptionsSchema,
} from './assumptions';
import { financeConfig } from '../marketplace-config';

const { assumptionLimits: limits } = financeConfig;

describe('finance assumptions', () => {
  // These inputs drive the independent worked examples and must stay explicit.
  it('uses the documented immutable screening defaults', () => {
    expect(defaultFinanceAssumptions).toEqual({
      buyerClosingRate: 0.03,
      sellerTransactionRate: 0.06,
      monthlyCarryingCostUsd: 750,
      flipDurationMonths: 6,
      vacancyRate: 0.05,
      operatingExpenseRate: 0.35,
    });

    expect(Object.isFrozen(defaultFinanceAssumptions)).toBe(true);
  });

  // Zero costs and full vacancy are valid. Seller costs must leave a positive share at resale.
  it.each([
    {
      buyerClosingRate: limits.buyerClosingRate.min,
      sellerTransactionRate: limits.sellerTransactionRate.min,
      monthlyCarryingCostUsd: limits.monthlyCarryingCostUsd.min,
      flipDurationMonths: limits.flipDurationMonths.min,
      vacancyRate: limits.vacancyRate.min,
      operatingExpenseRate: limits.operatingExpenseRate.min,
    },
    {
      buyerClosingRate: limits.buyerClosingRate.max,
      sellerTransactionRate:
        limits.sellerTransactionRate.maxExclusive * (1 - Number.EPSILON),
      monthlyCarryingCostUsd: limits.monthlyCarryingCostUsd.max,
      flipDurationMonths: limits.flipDurationMonths.max,
      vacancyRate: limits.vacancyRate.max,
      operatingExpenseRate: limits.operatingExpenseRate.max,
    },
  ])('accepts supported boundaries: %j', (profile) => {
    expect(financeAssumptionsSchema.parse(profile)).toEqual(profile);
  });

  // Invalid and missing inputs must produce field issues without coercing values or supplying defaults.
  it.each([
    ['buyerClosingRate', undefined],
    ['buyerClosingRate', '0.03'],
    ['buyerClosingRate', limits.buyerClosingRate.min - 0.01],
    ['buyerClosingRate', limits.buyerClosingRate.max + 0.01],
    ['sellerTransactionRate', limits.sellerTransactionRate.min - 0.01],
    ['sellerTransactionRate', limits.sellerTransactionRate.maxExclusive],
    ['sellerTransactionRate', Infinity],
    ['monthlyCarryingCostUsd', ' '],
    ['monthlyCarryingCostUsd', null],
    ['monthlyCarryingCostUsd', false],
    ['monthlyCarryingCostUsd', limits.monthlyCarryingCostUsd.min - 0.01],
    ['monthlyCarryingCostUsd', limits.monthlyCarryingCostUsd.max + 0.01],
    ['flipDurationMonths', limits.flipDurationMonths.min - 1],
    ['flipDurationMonths', limits.flipDurationMonths.min + 0.5],
    ['flipDurationMonths', limits.flipDurationMonths.max + 1],
    ['vacancyRate', Number.NaN],
    ['vacancyRate', limits.vacancyRate.min - 0.01],
    ['vacancyRate', limits.vacancyRate.max + 0.01],
    ['operatingExpenseRate', limits.operatingExpenseRate.min - 0.01],
    ['operatingExpenseRate', Infinity],
    ['operatingExpenseRate', limits.operatingExpenseRate.max + 1],
  ] as const)('rejects %s = %j', (key, value) => {
    const result = financeAssumptionsSchema.safeParse({
      ...defaultFinanceAssumptions,
      [key]: value,
    });

    expect(result.error?.issues.map((issue) => issue.path)).toContainEqual([
      key,
    ]);
  });

  // Expenses can exceed gross rent, and negative zero should display as zero cost.
  it('accepts expense rates above 100% and normalizes signed zero carrying cost', () => {
    const profile = financeAssumptionsSchema.parse({
      ...defaultFinanceAssumptions,
      operatingExpenseRate: 1.25,
      monthlyCarryingCostUsd: -0,
    });

    expect(profile.operatingExpenseRate).toBe(1.25);
    expect(profile.monthlyCarryingCostUsd).toBe(0);
  });

  // A missing profile or an unknown key suggests broken or stale persisted data.
  it.each([
    { label: 'null', profile: null },
    { label: 'array', profile: [] },
    {
      label: 'object with an unknown key',
      profile: { ...defaultFinanceAssumptions, unknownRate: 0 },
    },
  ])('rejects an unsupported profile shape: $label', ({ profile }) => {
    expect(financeAssumptionsSchema.safeParse(profile).success).toBe(false);
  });
});
