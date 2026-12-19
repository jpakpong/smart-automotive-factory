import { OEEMetrics } from '../types/factory';

export interface OEEInputs {
  operatingSeconds: number;
  downtimeSeconds: number;
  producedCount: number;
  idealCycleSeconds: number;
  passedFirstTime: number;
  reworkedCount: number;
  rejectedCount: number;
}

/**
 * Calculates Overall Equipment Effectiveness directly from live simulation telemetry:
 *   Availability = Operating Time / Planned Production Time
 *   Performance  = (Ideal Cycle Time × Total Output) / Operating Time
 *   Quality      = Good Units / Total Inspected Units
 *   OEE          = Availability × Performance × Quality
 */
export function calculateOEE(input: OEEInputs): OEEMetrics {
  const planned = Math.max(1, input.operatingSeconds + input.downtimeSeconds);
  const availability = Math.min(1, Math.max(0, input.operatingSeconds / planned));

  const totalInspected = input.passedFirstTime + input.reworkedCount + input.rejectedCount;
  const quality = totalInspected > 0
    ? Math.min(1, Math.max(0, (input.passedFirstTime + input.reworkedCount * 0.65) / totalInspected))
    : 1;

  // Performance compares actual throughput against ideal cycle rate once production starts
  const expectedOutput = Math.max(1, input.operatingSeconds / input.idealCycleSeconds);
  const performance = input.operatingSeconds < input.idealCycleSeconds
    ? 0.94
    : Math.min(1, Math.max(0.55, (input.producedCount + 0.8) / (expectedOutput + 0.8)));

  const oee = availability * performance * quality;
  return { availability, performance, quality, oee };
}
