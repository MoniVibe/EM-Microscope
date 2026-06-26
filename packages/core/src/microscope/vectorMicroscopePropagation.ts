import { fnv1a64, stableStringify } from "../scene/hashScene";
import {
  accumulateCoherentFieldContributions,
  type CoherenceAccumulationResult,
  type CoherentFieldContribution
} from "./coherenceAccumulator";
import type { CoherentMode } from "../physics/modes";
import type { PhysicsComplexVec3 } from "../physics/fields";
import type { SourceAverageAxis } from "../sources/sourceModel";
import type { CompiledSourceProgram } from "../sources/coherentModeCompiler";
import {
  applyVectorPupilToField,
  evaluateVectorPupil,
  vectorPupilFidelityWarning,
  type VectorPupilModel
} from "../optics/pupil/vectorPupil";

export type PupilSamplingPoint = {
  id: string;
  rho: number;
  phiRad: number;
  weight: number;
};

export type VectorPupilFieldSample = {
  id: string;
  modeId: string;
  pupilPointId: string;
  statisticalModeIndex: number;
  wavelengthM: number;
  field: PhysicsComplexVec3;
  insideAperture: boolean;
  opdM: number;
  weight: number;
};

export type VectorMicroscopePropagationResult = {
  schema: "emmicro.microscope.vectorPupilPropagation.v1";
  id: string;
  label: string;
  sourceProgramId?: string;
  pupilId: string;
  sampleCount: number;
  modeCount: number;
  fieldSamples: VectorPupilFieldSample[];
  accumulation: CoherenceAccumulationResult;
  approximationLabels: string[];
  warnings: string[];
  resultHash: string;
};

export function defaultPupilSampling(count: number): PupilSamplingPoint[] {
  const requested = Math.max(1, Math.round(count));
  if (requested === 1) return [{ id: "center", rho: 0, phiRad: 0, weight: 1 }];
  const samples: PupilSamplingPoint[] = [{ id: "center", rho: 0, phiRad: 0, weight: 1 }];
  const remaining = requested - 1;
  const goldenAngleRad = Math.PI * (3 - Math.sqrt(5));
  for (let index = 0; index < remaining; index += 1) {
    samples.push({
      id: `pupil-${index}`,
      rho: Math.sqrt((index + 0.5) / remaining),
      phiRad: (index + 1) * goldenAngleRad,
      weight: 1
    });
  }
  return normalizePupilSampling(samples);
}

export function propagateSourceProgramThroughVectorPupil(input: {
  id: string;
  label: string;
  sourceProgram: CompiledSourceProgram;
  pupil: VectorPupilModel;
  pupilSamples?: PupilSamplingPoint[];
}): VectorMicroscopePropagationResult {
  return propagateModesThroughVectorPupil({
    id: input.id,
    label: input.label,
    modes: input.sourceProgram.modes,
    averageAxes: input.sourceProgram.averageAxes,
    sourceProgramId: input.sourceProgram.id,
    pupil: input.pupil,
    pupilSamples: input.pupilSamples
  });
}

export function propagateModesThroughVectorPupil(input: {
  id: string;
  label: string;
  modes: readonly CoherentMode[];
  averageAxes: SourceAverageAxis[];
  pupil: VectorPupilModel;
  sourceProgramId?: string;
  pupilSamples?: PupilSamplingPoint[];
}): VectorMicroscopePropagationResult {
  const pupilSamples = normalizePupilSampling(input.pupilSamples ?? defaultPupilSampling(9));
  const fieldSamples: VectorPupilFieldSample[] = [];
  const contributions: CoherentFieldContribution[] = [];
  const warnings = new Set<string>();
  const fidelityWarning = vectorPupilFidelityWarning(input.pupil.fidelityLevel);
  if (fidelityWarning) warnings.add(fidelityWarning);
  warnings.add("Vector pupil propagation is a pupil-plane contract scaffold, not a validated Debye-Wolf image-space propagator.");

  for (const mode of input.modes) {
    for (const pupilPoint of pupilSamples) {
      const pupilSample = evaluateVectorPupil(input.pupil, pupilPoint.rho, pupilPoint.phiRad, mode.wavelengthM);
      const field = applyVectorPupilToField(mode.electricField, pupilSample);
      const sampleWeight = mode.weight * pupilPoint.weight;
      const sampleId = `${mode.id}@${pupilPoint.id}`;
      fieldSamples.push({
        id: sampleId,
        modeId: mode.id,
        pupilPointId: pupilPoint.id,
        statisticalModeIndex: mode.statisticalModeIndex,
        wavelengthM: mode.wavelengthM,
        field,
        insideAperture: pupilSample.insideAperture,
        opdM: pupilSample.opdM,
        weight: sampleWeight
      });
      contributions.push({
        id: sampleId,
        statisticalModeIndex: mode.statisticalModeIndex,
        weight: sampleWeight,
        electricField: field,
        averageAxes: input.averageAxes
      });
      for (const warning of pupilSample.warnings) warnings.add(warning);
    }
  }

  const draft = {
    schema: "emmicro.microscope.vectorPupilPropagation.v1" as const,
    id: input.id,
    label: input.label,
    sourceProgramId: input.sourceProgramId,
    pupilId: input.pupil.id,
    sampleCount: pupilSamples.length,
    modeCount: input.modes.length,
    fieldSamples,
    accumulation: accumulateCoherentFieldContributions(contributions, input.averageAxes),
    approximationLabels: [
      "pupil-plane-vector-field-contract",
      input.pupil.fidelityLevel
    ],
    warnings: Array.from(warnings).sort()
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function normalizePupilSampling(samples: PupilSamplingPoint[]): PupilSamplingPoint[] {
  const weightSum = samples.reduce((sum, sample) => sum + sample.weight, 0);
  if (samples.length === 0 || weightSum <= 0) throw new Error("pupil sampling requires at least one positive-weight sample");
  return samples.map((sample) => {
    if (sample.rho < 0 || !Number.isFinite(sample.rho)) throw new Error(`invalid pupil sample rho for ${sample.id}`);
    return { ...sample, weight: sample.weight / weightSum };
  });
}
