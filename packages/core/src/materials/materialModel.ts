import { fnv1a64, stableStringify } from "../scene/hashScene";
import { relativePermittivityFromNPlusIK, type ComplexRefractiveIndexLike } from "../physics/conventions";
import type { Complex } from "../maxwell/complex";

export type MaterialExtrapolationPolicy = "error" | "clamp-with-warning" | "allow-with-warning";
export type MaterialInterpolation = "linear";

export type MaterialProvenance = {
  sourceName: string;
  sourceCitation?: string;
  sourceRecordId?: string;
  sourceVersion?: string;
  qualityNotes?: string[];
};

export type ConstantIndexMaterialModel = {
  kind: "constant-index";
  refractiveIndex: ComplexRefractiveIndexLike;
};

export type TabulatedIndexMaterialModel = {
  kind: "tabulated-index";
  interpolation: MaterialInterpolation;
  extrapolation: MaterialExtrapolationPolicy;
  samples: Array<{ wavelengthM: number; n: number; k: number }>;
};

export type CauchyMaterialModel = {
  kind: "cauchy";
  a: number;
  bUm2: number;
  cUm4?: number;
  k?: number;
};

export type SellmeierMaterialModel = {
  kind: "sellmeier";
  b: readonly [number, number, number];
  cUm2: readonly [number, number, number];
  k?: number;
};

export type OpticalMaterialModel =
  | ConstantIndexMaterialModel
  | TabulatedIndexMaterialModel
  | CauchyMaterialModel
  | SellmeierMaterialModel;

export type OpticalMaterialRecord = {
  schema: "emmicro.materialModel.v1";
  id: string;
  label: string;
  model: OpticalMaterialModel;
  validWavelengthRangeM?: readonly [number, number];
  temperatureC?: number;
  provenance: MaterialProvenance;
};

export type EvaluatedMaterial = {
  schema: "emmicro.evaluatedMaterial.v1";
  materialId: string;
  label: string;
  wavelengthM: number;
  refractiveIndex: ComplexRefractiveIndexLike;
  epsilonR: Complex;
  passive: boolean;
  warnings: string[];
  materialHash: string;
};

export function evaluateMaterialAtWavelength(record: OpticalMaterialRecord, wavelengthM: number): EvaluatedMaterial {
  if (!Number.isFinite(wavelengthM) || wavelengthM <= 0) throw new Error("material wavelengthM must be positive");
  const warnings: string[] = [];
  const refractiveIndex = evaluateIndex(record, wavelengthM, warnings);
  if (refractiveIndex.k < 0) {
    warnings.push("Material extinction coefficient k is negative under the public n+ik convention; passivity is false.");
  }
  const epsilonR = relativePermittivityFromNPlusIK(refractiveIndex);
  const draft = {
    schema: "emmicro.evaluatedMaterial.v1" as const,
    materialId: record.id,
    label: record.label,
    wavelengthM,
    refractiveIndex,
    epsilonR,
    passive: refractiveIndex.k >= 0,
    warnings
  };
  return {
    ...draft,
    materialHash: fnv1a64(stableStringify({ record, wavelengthM, refractiveIndex }))
  };
}

export function constantIndexMaterial(input: {
  id: string;
  label: string;
  n: number;
  k?: number;
  sourceName?: string;
  sourceCitation?: string;
}): OpticalMaterialRecord {
  return {
    schema: "emmicro.materialModel.v1",
    id: input.id,
    label: input.label,
    model: { kind: "constant-index", refractiveIndex: { n: input.n, k: input.k ?? 0 } },
    provenance: {
      sourceName: input.sourceName ?? "constant diagnostic material",
      sourceCitation: input.sourceCitation
    }
  };
}

function evaluateIndex(record: OpticalMaterialRecord, wavelengthM: number, warnings: string[]): ComplexRefractiveIndexLike {
  if (record.validWavelengthRangeM) {
    const [min, max] = record.validWavelengthRangeM;
    if (wavelengthM < min || wavelengthM > max) warnings.push(`Wavelength ${wavelengthM} m is outside declared material range ${min}-${max} m.`);
  }
  const model = record.model;
  if (model.kind === "constant-index") return validateIndex(model.refractiveIndex);
  if (model.kind === "tabulated-index") return evaluateTabulated(model, wavelengthM, warnings);
  if (model.kind === "cauchy") {
    const lambdaUm = wavelengthM * 1e6;
    const lambda2 = lambdaUm * lambdaUm;
    return validateIndex({ n: model.a + model.bUm2 / lambda2 + (model.cUm4 ?? 0) / (lambda2 * lambda2), k: model.k ?? 0 });
  }
  const lambdaUm = wavelengthM * 1e6;
  const lambda2 = lambdaUm * lambdaUm;
  const sum = model.b.reduce((acc, b, index) => {
    const resonanceUm2 = model.cUm2[index];
    if (resonanceUm2 === undefined) {
      return acc;
    }
    return acc + (b * lambda2) / (lambda2 - resonanceUm2);
  }, 0);
  return validateIndex({ n: Math.sqrt(Math.max(0, 1 + sum)), k: model.k ?? 0 });
}

function evaluateTabulated(model: TabulatedIndexMaterialModel, wavelengthM: number, warnings: string[]): ComplexRefractiveIndexLike {
  const samples = [...model.samples].sort((a, b) => a.wavelengthM - b.wavelengthM);
  if (samples.length === 0) throw new Error("tabulated material requires at least one sample");
  for (const sample of samples) validateIndex(sample);
  const first = samples[0];
  const last = samples[samples.length - 1];
  if (!first || !last) throw new Error("tabulated material requires samples");
  if (wavelengthM <= first.wavelengthM) {
    return extrapolateOrClamp(model, first, wavelengthM, warnings, "below");
  }
  if (wavelengthM >= last.wavelengthM) {
    return extrapolateOrClamp(model, last, wavelengthM, warnings, "above");
  }
  const upperIndex = samples.findIndex((sample) => sample.wavelengthM >= wavelengthM);
  const upper = samples[upperIndex];
  const lower = samples[upperIndex - 1];
  if (!upper || !lower) return validateIndex(first);
  const t = (wavelengthM - lower.wavelengthM) / (upper.wavelengthM - lower.wavelengthM);
  return validateIndex({
    n: lower.n + (upper.n - lower.n) * t,
    k: lower.k + (upper.k - lower.k) * t
  });
}

function extrapolateOrClamp(
  model: TabulatedIndexMaterialModel,
  sample: { wavelengthM: number; n: number; k: number },
  wavelengthM: number,
  warnings: string[],
  side: "below" | "above"
): ComplexRefractiveIndexLike {
  if (wavelengthM === sample.wavelengthM) return validateIndex(sample);
  if (model.extrapolation === "error") throw new Error(`wavelength is ${side} tabulated material range`);
  warnings.push(`Wavelength is ${side} tabulated range; ${model.extrapolation === "clamp-with-warning" ? "clamped to nearest sample" : "using nearest-sample extrapolation placeholder"}.`);
  return validateIndex(sample);
}

function validateIndex(index: ComplexRefractiveIndexLike): ComplexRefractiveIndexLike {
  if (!Number.isFinite(index.n) || !Number.isFinite(index.k)) throw new Error("material index values must be finite");
  if (index.n <= 0) throw new Error("material refractive index n must be positive");
  return { n: index.n, k: index.k };
}
