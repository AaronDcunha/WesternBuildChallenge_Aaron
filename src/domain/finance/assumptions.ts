import { z } from 'zod';
import { financeConfig } from '../marketplace-config';

const { assumptionLimits: limits } = financeConfig;

/** Validates the complete screening profile. Rates are decimal fractions, not percentages. */
export const financeAssumptionsSchema = z
  .strictObject({
    buyerClosingRate: z
      .number()
      .min(limits.buyerClosingRate.min)
      .max(limits.buyerClosingRate.max),
    sellerTransactionRate: z
      .number()
      .min(limits.sellerTransactionRate.min)
      .lt(limits.sellerTransactionRate.maxExclusive),
    monthlyCarryingCostUsd: z
      .number()
      .min(limits.monthlyCarryingCostUsd.min)
      .max(limits.monthlyCarryingCostUsd.max)
      .transform((cost) => (cost === 0 ? 0 : cost)),
    flipDurationMonths: z
      .int()
      .min(limits.flipDurationMonths.min)
      .max(limits.flipDurationMonths.max),
    vacancyRate: z
      .number()
      .min(limits.vacancyRate.min)
      .max(limits.vacancyRate.max),
    operatingExpenseRate: z
      .number()
      .min(limits.operatingExpenseRate.min)
      .max(limits.operatingExpenseRate.max),
  })
  .readonly()
  .brand<'FinanceAssumptions'>();

export type FinanceAssumptions = z.output<typeof financeAssumptionsSchema>;

export const defaultFinanceAssumptions = financeAssumptionsSchema.parse(
  financeConfig.defaultAssumptions,
);
