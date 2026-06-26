import { cabs2, cadd, complex, cscale } from "../maxwell/complex";
import type { SourceAverageAxis } from "../sources/sourceModel";
import type { PhysicsComplexVec3 } from "../physics/fields";
import type { CoherentMode } from "../physics/modes";

export type CoherentFieldContribution = {
  id: string;
  statisticalModeIndex: number;
  weight: number;
  electricField: PhysicsComplexVec3;
  averageAxes?: SourceAverageAxis[];
};

export type CoherenceAccumulationGroup = {
  statisticalModeIndex: number;
  contributionIds: string[];
  fieldSum: PhysicsComplexVec3;
  intensity: number;
};

export type CoherenceAccumulationResult = {
  schema: "emmicro.microscope.coherenceAccumulation.v1";
  totalIntensity: number;
  groups: CoherenceAccumulationGroup[];
  averageAxes: SourceAverageAxis[];
  warnings: string[];
};

export function contributionFromCoherentMode(mode: CoherentMode, averageAxes: SourceAverageAxis[] = []): CoherentFieldContribution {
  return {
    id: mode.id,
    statisticalModeIndex: mode.statisticalModeIndex,
    weight: mode.weight,
    electricField: mode.electricField,
    averageAxes
  };
}

export function accumulateCoherentFieldContributions(
  contributions: readonly CoherentFieldContribution[],
  averageAxes: SourceAverageAxis[] = inferredAverageAxes(contributions)
): CoherenceAccumulationResult {
  if (contributions.length === 0) {
    return {
      schema: "emmicro.microscope.coherenceAccumulation.v1",
      totalIntensity: 0,
      groups: [],
      averageAxes,
      warnings: ["No field contributions were provided."]
    };
  }

  const statisticalModeCount = new Set(contributions.map((contribution) => contribution.statisticalModeIndex)).size;
  if (statisticalModeCount > 1 && averageAxes.length === 0) {
    throw new Error("Incoherent accumulation requires labelled average axes.");
  }

  const grouped = new Map<number, CoherentFieldContribution[]>();
  for (const contribution of contributions) {
    if (contribution.weight < 0 || !Number.isFinite(contribution.weight)) throw new Error(`Invalid contribution weight for ${contribution.id}`);
    const existing = grouped.get(contribution.statisticalModeIndex) ?? [];
    existing.push(contribution);
    grouped.set(contribution.statisticalModeIndex, existing);
  }

  const groups = [...grouped.entries()]
    .sort(([a], [b]) => a - b)
    .map(([statisticalModeIndex, groupContributions]) => {
      const fieldSum = groupContributions.reduce(
        (sum, contribution) => addComplexVec3(sum, scaleFieldByAmplitude(contribution.electricField, Math.sqrt(contribution.weight))),
        zeroField()
      );
      return {
        statisticalModeIndex,
        contributionIds: groupContributions.map((contribution) => contribution.id),
        fieldSum,
        intensity: fieldIntensity(fieldSum)
      };
    });

  return {
    schema: "emmicro.microscope.coherenceAccumulation.v1",
    totalIntensity: groups.reduce((sum, group) => sum + group.intensity, 0),
    groups,
    averageAxes,
    warnings: []
  };
}

export function fieldIntensity(field: PhysicsComplexVec3): number {
  return cabs2(field[0]) + cabs2(field[1]) + cabs2(field[2]);
}

function inferredAverageAxes(contributions: readonly CoherentFieldContribution[]): SourceAverageAxis[] {
  return Array.from(new Set(contributions.flatMap((contribution) => contribution.averageAxes ?? []))).sort();
}

function zeroField(): PhysicsComplexVec3 {
  return [complex(0), complex(0), complex(0)];
}

function addComplexVec3(a: PhysicsComplexVec3, b: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cadd(a[0], b[0]), cadd(a[1], b[1]), cadd(a[2], b[2])];
}

function scaleFieldByAmplitude(field: PhysicsComplexVec3, amplitude: number): PhysicsComplexVec3 {
  return [cscale(field[0], amplitude), cscale(field[1], amplitude), cscale(field[2], amplitude)];
}
