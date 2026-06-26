import { cadd, cis, cmul, complex } from "../../maxwell/complex";
import {
  accumulateCoherentFieldContributions,
  fieldIntensity,
  type CoherenceAccumulationResult,
  type CoherentFieldContribution
} from "../../microscope/coherenceAccumulator";
import type { PupilSamplingPoint, VectorPupilFieldSample } from "../../microscope/vectorMicroscopePropagation";
import type { PhysicsComplexVec3 } from "../../physics/fields";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import type { SourceAverageAxis } from "../../sources/sourceModel";

export type ImagePlanePoint = {
  id: string;
  xM: number;
  yM: number;
  zM?: number;
};

export type VectorImagePointResult = {
  point: ImagePlanePoint;
  field: PhysicsComplexVec3;
  intensity: number;
  accumulation: CoherenceAccumulationResult;
};

export type VectorDebyeWolfPropagationResult = {
  schema: "emmicro.optics.vectorDebyeWolfPropagation.v1";
  id: string;
  label: string;
  objectiveNA: number;
  immersionRefractiveIndex: number;
  imagePoints: VectorImagePointResult[];
  approximationLabels: string[];
  warnings: string[];
  resultHash: string;
};

export function propagateVectorPupilToImagePlane(input: {
  id: string;
  label: string;
  pupilFieldSamples: readonly VectorPupilFieldSample[];
  pupilSamples: readonly PupilSamplingPoint[];
  imagePoints: readonly ImagePlanePoint[];
  objectiveNA: number;
  immersionRefractiveIndex: number;
  averageAxes: SourceAverageAxis[];
}): VectorDebyeWolfPropagationResult {
  if (input.objectiveNA <= 0 || !Number.isFinite(input.objectiveNA)) throw new Error("objectiveNA must be positive");
  if (input.immersionRefractiveIndex <= 0 || !Number.isFinite(input.immersionRefractiveIndex)) throw new Error("immersionRefractiveIndex must be positive");
  if (input.objectiveNA > input.immersionRefractiveIndex + 1e-12) throw new Error("objectiveNA cannot exceed immersion refractive index");
  if (input.imagePoints.length === 0) throw new Error("at least one image point is required");

  const pupilById = new Map(input.pupilSamples.map((sample) => [sample.id, sample]));
  const warnings = new Set<string>([
    "Vector Debye-Wolf propagation is a sampled image-plane scaffold; validate against Airy/vector benchmarks before using as a rigorous microscope engine.",
    "No physical prescription tracing, apodization law, or polarization transport beyond the supplied pupil field is inferred here."
  ]);
  const imagePoints = input.imagePoints.map((point) => {
    const contributions: CoherentFieldContribution[] = [];
    for (const fieldSample of input.pupilFieldSamples) {
      if (!fieldSample.insideAperture) continue;
      const pupil = pupilById.get(fieldSample.pupilPointId);
      if (!pupil) throw new Error(`missing pupil sample ${fieldSample.pupilPointId}`);
      const direction = directionCosinesFromPupil(pupil, input.objectiveNA, input.immersionRefractiveIndex);
      const phase = phaseAtImagePoint(fieldSample.wavelengthM, input.immersionRefractiveIndex, direction, point);
      contributions.push({
        id: `${fieldSample.id}->${point.id}`,
        statisticalModeIndex: fieldSample.statisticalModeIndex,
        weight: fieldSample.weight,
        electricField: multiplyFieldByPhase(fieldSample.field, phase),
        averageAxes: input.averageAxes
      });
    }
    const accumulation = accumulateCoherentFieldContributions(contributions, input.averageAxes);
    const field = accumulation.groups.reduce((sum, group) => addField(sum, group.fieldSum), zeroField());
    return {
      point,
      field,
      intensity: fieldIntensity(field),
      accumulation
    };
  });

  const draft = {
    schema: "emmicro.optics.vectorDebyeWolfPropagation.v1" as const,
    id: input.id,
    label: input.label,
    objectiveNA: input.objectiveNA,
    immersionRefractiveIndex: input.immersionRefractiveIndex,
    imagePoints,
    approximationLabels: ["sampled-vector-debye-wolf-scaffold", "complex-vector-field-preserved"],
    warnings: Array.from(warnings).sort()
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

export function directionCosinesFromPupil(
  pupil: Pick<PupilSamplingPoint, "rho" | "phiRad">,
  objectiveNA: number,
  immersionRefractiveIndex: number
): readonly [number, number, number] {
  const sinTheta = Math.min(1, (objectiveNA / immersionRefractiveIndex) * pupil.rho);
  const sx = sinTheta * Math.cos(pupil.phiRad);
  const sy = sinTheta * Math.sin(pupil.phiRad);
  const sz = Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy));
  return [sx, sy, sz];
}

function phaseAtImagePoint(
  wavelengthM: number,
  refractiveIndex: number,
  direction: readonly [number, number, number],
  point: ImagePlanePoint
) {
  const k = (2 * Math.PI * refractiveIndex) / wavelengthM;
  return cis(k * (direction[0] * point.xM + direction[1] * point.yM + direction[2] * (point.zM ?? 0)));
}

function multiplyFieldByPhase(field: PhysicsComplexVec3, phase: ReturnType<typeof cis>): PhysicsComplexVec3 {
  return [cmul(field[0], phase), cmul(field[1], phase), cmul(field[2], phase)];
}

function addField(a: PhysicsComplexVec3, b: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cadd(a[0], b[0]), cadd(a[1], b[1]), cadd(a[2], b[2])];
}

function zeroField(): PhysicsComplexVec3 {
  return [complex(0), complex(0), complex(0)];
}
