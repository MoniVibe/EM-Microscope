import type { PhysicsComplexVec3 } from "../../physics/fields";
import { poyntingFluxThroughNormal } from "../../physics/fields";
import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createFieldResidualArtifact,
  type FieldResidualArtifact
} from "../../validation/solverContracts";
import { cabs, cadd, cdiv, cis, cmul, complex, cround, cscale, csub, type Complex } from "../complex";
import type { MaxwellPolarization } from "../planarTmm";
import { complexExpI } from "./rcwaMath";
import {
  runRigorousRcwa1d,
  solveRigorousRcwa1dLayerFieldSolution,
  type RigorousRcwa1dLayerFieldSolution,
  type RigorousRcwa1dResult,
  type RigorousRcwa1dSpec
} from "./rigorousRcwa1d";

export type RigorousRcwa1dNearFieldInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dSpec;
  zSamplesM?: number[];
  xSampleCount?: number;
  tolerance?: number;
};

export type RigorousRcwa1dNearFieldSpatialSample = {
  xM: number;
  normalizedX: number;
  electricField: PhysicsComplexVec3;
  magneticField: PhysicsComplexVec3;
  poyntingFluxZ: number;
};

export type RigorousRcwa1dNearFieldPlane = {
  zM: number;
  normalizedZ: number;
  primaryTangentialHarmonics: Complex[];
  companionTangentialHarmonics: Complex[];
  longitudinalHarmonics: Complex[];
  spatialSamples: RigorousRcwa1dNearFieldSpatialSample[];
};

export type RigorousRcwa1dNearFieldDiagnostic = {
  schema: "emmicro.maxwell.rcwa.rigorous1dNearFieldDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rigorous-rcwa-1d.near-field-monitor.v0";
  sourceResultHash: string;
  layerFieldSolutionHash: string;
  polarization: MaxwellPolarization;
  wavelengthM: number;
  periodM: number;
  thicknessM: number;
  harmonicCount: number;
  zSamplesM: number[];
  xSampleCount: number;
  planes: RigorousRcwa1dNearFieldPlane[];
  residuals: {
    leftBoundaryPrimaryResidual: number;
    rightBoundaryPrimaryResidual: number;
    leftBoundaryCompanionResidual: number;
    rightBoundaryCompanionResidual: number;
    sourceBoundaryResidual: number;
    maxFiniteFieldResidual: number;
  };
  warnings: string[];
  limitations: string[];
  resultHash: string;
};

export type RigorousRcwa1dNearFieldResidualArtifactInput = RigorousRcwa1dNearFieldInput;

export const rigorousRcwa1dNearFieldLimitations = [
  "This emits finite 1D near-field monitor samples inside the current single patterned layer from the solved modal forward/backward coefficients.",
  "TE samples include Ey, Hx, and Hz; TM samples include Ex, Ez, and Hy using inverse-epsilon Fourier convolution for Ez.",
  "This is a single-layer 1D monitor diagnostic; stack-internal monitors, 2D vector near fields, and substrate/superstrate monitor planes remain gated separately."
] as const;

export function diagnoseRigorousRcwa1dNearField(input: RigorousRcwa1dNearFieldInput): RigorousRcwa1dNearFieldDiagnostic {
  const result = runRigorousRcwa1d(input.spec);
  const fieldSolution = solveRigorousRcwa1dLayerFieldSolution(input.spec);
  const zSamplesM = normalizeZSamples(input.zSamplesM ?? [0, input.spec.thicknessM / 2, input.spec.thicknessM], input.spec.thicknessM);
  const xSampleCount = normalizeXSampleCount(input.xSampleCount ?? Math.max(3, input.spec.harmonicCount));
  const planes = zSamplesM.map((zM) => nearFieldPlane(input.spec, fieldSolution, zM, xSampleCount));
  const residuals = boundaryResiduals(input.spec, result, fieldSolution, planes);
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-8;
  const residualWarningList = residualWarnings(residuals, tolerance);
  const warnings = [
    ...result.warnings.map((warning) => `${warning.code}: ${warning.message}`),
    ...residualWarningList
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.rigorous1dNearFieldDiagnostic.v1" as const,
    id: input.id,
    label: input.label,
    status: residualWarningList.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rigorous-rcwa-1d.near-field-monitor.v0" as const,
    sourceResultHash: result.resultHash,
    layerFieldSolutionHash: fieldSolution.resultHash,
    polarization: input.spec.polarization,
    wavelengthM: input.spec.wavelengthM,
    periodM: input.spec.periodM,
    thicknessM: input.spec.thicknessM,
    harmonicCount: fieldSolution.harmonicCount,
    zSamplesM,
    xSampleCount,
    planes,
    residuals,
    warnings,
    limitations: [...rigorousRcwa1dNearFieldLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      planes: draft.planes.map(roundPlane),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

export function createRigorousRcwa1dNearFieldResidualArtifact(input: RigorousRcwa1dNearFieldResidualArtifactInput): FieldResidualArtifact {
  const diagnostic = diagnoseRigorousRcwa1dNearField(input);
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-8;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "rcwa-1d-near-field-left-boundary-primary-residual",
        label: "1D RCWA near-field left boundary primary residual",
        value: diagnostic.residuals.leftBoundaryPrimaryResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "rcwa-1d-near-field-right-boundary-primary-residual",
        label: "1D RCWA near-field right boundary primary residual",
        value: diagnostic.residuals.rightBoundaryPrimaryResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "rcwa-1d-near-field-left-boundary-companion-residual",
        label: "1D RCWA near-field left boundary companion residual",
        value: diagnostic.residuals.leftBoundaryCompanionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "rcwa-1d-near-field-right-boundary-companion-residual",
        label: "1D RCWA near-field right boundary companion residual",
        value: diagnostic.residuals.rightBoundaryCompanionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "rcwa-1d-near-field-finite-sample-residual",
        label: "1D RCWA near-field finite sample residual",
        value: diagnostic.residuals.maxFiniteFieldResidual,
        tolerance,
        unit: "normalized"
      }
    ],
    diagnostics: [diagnosticsFor(diagnostic)],
    warnings: diagnostic.warnings
  });
}

function nearFieldPlane(
  spec: RigorousRcwa1dSpec,
  solution: RigorousRcwa1dLayerFieldSolution,
  zM: number,
  xSampleCount: number
): RigorousRcwa1dNearFieldPlane {
  const primaryTangentialHarmonics = layerPrimaryTangentialHarmonics(spec, solution, zM);
  const companionTangentialHarmonics = layerCompanionTangentialHarmonics(spec, solution, zM);
  const longitudinalHarmonics = spec.polarization === "TE"
    ? primaryTangentialHarmonics.map((value, index) => cscale(value, solution.normalizedKx[index]!))
    : tmLongitudinalElectricHarmonics(solution, primaryTangentialHarmonics);
  return {
    zM,
    normalizedZ: zM / Math.max(1e-30, spec.thicknessM),
    primaryTangentialHarmonics,
    companionTangentialHarmonics,
    longitudinalHarmonics,
    spatialSamples: Array.from({ length: xSampleCount }, (_, index) => {
      const normalizedX = index / xSampleCount;
      const xM = normalizedX * spec.periodM;
      const primary = spatialFourierValue(solution.normalizedKx, primaryTangentialHarmonics, xM, spec.wavelengthM);
      const companion = spatialFourierValue(solution.normalizedKx, companionTangentialHarmonics, xM, spec.wavelengthM);
      const longitudinal = spatialFourierValue(solution.normalizedKx, longitudinalHarmonics, xM, spec.wavelengthM);
      const fields = fieldsForSpatialSample(spec.polarization, primary, companion, longitudinal);
      return {
        xM,
        normalizedX,
        ...fields,
        poyntingFluxZ: poyntingFluxThroughNormal(fields.electricField, fields.magneticField, [0, 0, 1])
      };
    })
  };
}

function layerPrimaryTangentialHarmonics(spec: RigorousRcwa1dSpec, solution: RigorousRcwa1dLayerFieldSolution, zM: number): Complex[] {
  return modalSum(solution, zM, spec.thicknessM, solution.electricEigenvectors, 1);
}

function layerCompanionTangentialHarmonics(spec: RigorousRcwa1dSpec, solution: RigorousRcwa1dLayerFieldSolution, zM: number): Complex[] {
  return modalSum(solution, zM, spec.thicknessM, solution.layerAdmittance, -1);
}

function modalSum(
  solution: RigorousRcwa1dLayerFieldSolution,
  zM: number,
  thicknessM: number,
  basis: readonly (readonly Complex[])[],
  backwardSign: 1 | -1
): Complex[] {
  const k0 = (2 * Math.PI) / solution.wavelengthM;
  const output = Array.from({ length: solution.normalizedKx.length }, () => complex(0));
  for (let harmonic = 0; harmonic < output.length; harmonic += 1) {
    let sum = complex(0);
    for (let mode = 0; mode < solution.layerQ.length; mode += 1) {
      const forwardPhase = complexExpI(cscale(solution.layerQ[mode]!, k0 * zM));
      const backwardPhase = complexExpI(cscale(solution.layerQ[mode]!, k0 * (thicknessM - zM)));
      const forward = cmul(solution.forwardModalAmplitudes[mode]!, forwardPhase);
      const backward = cscale(cmul(solution.backwardModalAmplitudes[mode]!, backwardPhase), backwardSign);
      sum = cadd(sum, cmul(basis[harmonic]![mode]!, cadd(forward, backward)));
    }
    output[harmonic] = sum;
  }
  return output;
}

function tmLongitudinalElectricHarmonics(solution: RigorousRcwa1dLayerFieldSolution, primaryTangentialHarmonics: readonly Complex[]): Complex[] {
  return solution.inverseEpsilonConvolution.map((row) => {
    let sum = complex(0);
    for (let col = 0; col < row.length; col += 1) {
      sum = cadd(sum, cmul(row[col]!, cscale(primaryTangentialHarmonics[col]!, -solution.normalizedKx[col]!)));
    }
    return sum;
  });
}

function fieldsForSpatialSample(
  polarization: MaxwellPolarization,
  primary: Complex,
  companion: Complex,
  longitudinal: Complex
): { electricField: PhysicsComplexVec3; magneticField: PhysicsComplexVec3 } {
  if (polarization === "TE") {
    return {
      electricField: [complex(0), primary, complex(0)],
      magneticField: [cscale(companion, -1), complex(0), longitudinal]
    };
  }
  return {
    electricField: [companion, complex(0), longitudinal],
    magneticField: [complex(0), primary, complex(0)]
  };
}

function spatialFourierValue(normalizedKx: readonly number[], coefficients: readonly Complex[], xM: number, wavelengthM: number): Complex {
  let sum = complex(0);
  const k0 = (2 * Math.PI) / wavelengthM;
  for (let index = 0; index < coefficients.length; index += 1) {
    sum = cadd(sum, cmul(coefficients[index]!, cis(k0 * normalizedKx[index]! * xM)));
  }
  return sum;
}

function boundaryResiduals(
  spec: RigorousRcwa1dSpec,
  result: RigorousRcwa1dResult,
  solution: RigorousRcwa1dLayerFieldSolution,
  planes: readonly RigorousRcwa1dNearFieldPlane[]
): RigorousRcwa1dNearFieldDiagnostic["residuals"] {
  const left = planes[0]!;
  const right = planes[planes.length - 1]!;
  const leftExpectedPrimary = solution.leftOutgoing.map((value, index) => cadd(value, index === solution.incidentOrderIndex ? complex(1) : complex(0)));
  const rightExpectedPrimary = solution.rightOutgoing;
  const leftExpectedCompanion = solution.leftOutgoing.map((value, index) => {
    const incident = index === solution.incidentOrderIndex ? complex(1) : complex(0);
    const leftDelta = csub(incident, value);
    return externalCompanion(spec, spec.superstrate, solution.normalizedKx[index]!, leftDelta);
  });
  const rightExpectedCompanion = solution.rightOutgoing.map((value, index) => externalCompanion(spec, spec.substrate, solution.normalizedKx[index]!, value));
  return {
    leftBoundaryPrimaryResidual: maxVectorResidual(left.primaryTangentialHarmonics, leftExpectedPrimary),
    rightBoundaryPrimaryResidual: maxVectorResidual(right.primaryTangentialHarmonics, rightExpectedPrimary),
    leftBoundaryCompanionResidual: maxVectorResidual(left.companionTangentialHarmonics, leftExpectedCompanion),
    rightBoundaryCompanionResidual: maxVectorResidual(right.companionTangentialHarmonics, rightExpectedCompanion),
    sourceBoundaryResidual: solution.boundaryResidual.maxRelativeResidual,
    maxFiniteFieldResidual: maxFiniteFieldResidual(planes)
  };
}

function externalCompanion(spec: RigorousRcwa1dSpec, material: RigorousRcwa1dSpec["superstrate"], normalizedKx: number, amplitude: Complex): Complex {
  const q = externalKz(material, normalizedKx);
  if (spec.polarization === "TE") return cmul(q, amplitude);
  return cmul(cdiv(q, {
    re: material.refractiveIndex.n * material.refractiveIndex.n - material.refractiveIndex.k * material.refractiveIndex.k,
    im: 2 * material.refractiveIndex.n * material.refractiveIndex.k
  }), amplitude);
}

function externalKz(material: RigorousRcwa1dSpec["superstrate"], normalizedKx: number): Complex {
  const n = material.refractiveIndex.n;
  const k = Math.abs(material.refractiveIndex.k);
  const squared = complex(n * n - k * k - normalizedKx * normalizedKx, 2 * n * k);
  const magnitude = Math.hypot(squared.re, squared.im);
  let value = complex(Math.sqrt(Math.max(0, (magnitude + squared.re) / 2)), Math.sign(squared.im || 1) * Math.sqrt(Math.max(0, (magnitude - squared.re) / 2)));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) value = cscale(value, -1);
  return value;
}

function maxVectorResidual(candidate: readonly Complex[], expected: readonly Complex[]): number {
  let residual = 0;
  for (let index = 0; index < candidate.length; index += 1) residual = Math.max(residual, cabs(csub(candidate[index]!, expected[index]!)));
  return residual;
}

function maxFiniteFieldResidual(planes: readonly RigorousRcwa1dNearFieldPlane[]): number {
  let residual = 0;
  for (const plane of planes) {
    for (const sample of plane.spatialSamples) {
      for (const value of [...sample.electricField, ...sample.magneticField]) {
        residual = Math.max(residual, Number.isFinite(value.re) && Number.isFinite(value.im) ? 0 : 1);
      }
      residual = Math.max(residual, Number.isFinite(sample.poyntingFluxZ) ? 0 : 1);
    }
  }
  return residual;
}

function normalizeZSamples(samples: readonly number[], thicknessM: number): number[] {
  if (thicknessM <= 0) throw new Error("1D RCWA near-field monitors require positive layer thickness");
  if (samples.length === 0) throw new Error("1D RCWA near-field monitors require at least one z sample");
  return [...new Set([0, ...samples, thicknessM].map((sample) => {
    if (!Number.isFinite(sample) || sample < -1e-15 || sample > thicknessM + 1e-15) throw new Error("1D RCWA near-field z samples must lie inside the layer");
    return Math.min(thicknessM, Math.max(0, sample));
  }))].sort((a, b) => a - b);
}

function normalizeXSampleCount(count: number): number {
  if (!Number.isFinite(count) || count < 1) throw new Error("1D RCWA near-field xSampleCount must be positive");
  return Math.max(1, Math.round(count));
}

function residualWarnings(residuals: RigorousRcwa1dNearFieldDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  for (const [label, value] of Object.entries(residuals)) {
    if (value > tolerance) warnings.push(`1D near-field ${label} ${value.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  return warnings;
}

function diagnosticsFor(diagnostic: RigorousRcwa1dNearFieldDiagnostic) {
  const truncationOrder = Math.floor(diagnostic.harmonicCount / 2);
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: diagnostic.residuals.sourceBoundaryResidual,
    boundaryResidual: Math.max(
      diagnostic.residuals.leftBoundaryPrimaryResidual,
      diagnostic.residuals.rightBoundaryPrimaryResidual,
      diagnostic.residuals.leftBoundaryCompanionResidual,
      diagnostic.residuals.rightBoundaryCompanionResidual
    ),
    harmonicTruncation: [-truncationOrder, truncationOrder],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function roundPlane(plane: RigorousRcwa1dNearFieldPlane): RigorousRcwa1dNearFieldPlane {
  return {
    ...plane,
    zM: round(plane.zM),
    normalizedZ: round(plane.normalizedZ),
    primaryTangentialHarmonics: plane.primaryTangentialHarmonics.map((value) => cround(value)),
    companionTangentialHarmonics: plane.companionTangentialHarmonics.map((value) => cround(value)),
    longitudinalHarmonics: plane.longitudinalHarmonics.map((value) => cround(value)),
    spatialSamples: plane.spatialSamples.map((sample) => ({
      ...sample,
      xM: round(sample.xM),
      normalizedX: round(sample.normalizedX),
      electricField: roundComplexVec3(sample.electricField),
      magneticField: roundComplexVec3(sample.magneticField),
      poyntingFluxZ: round(sample.poyntingFluxZ)
    }))
  };
}

function roundResiduals(residuals: RigorousRcwa1dNearFieldDiagnostic["residuals"]): RigorousRcwa1dNearFieldDiagnostic["residuals"] {
  return {
    leftBoundaryPrimaryResidual: round(residuals.leftBoundaryPrimaryResidual),
    rightBoundaryPrimaryResidual: round(residuals.rightBoundaryPrimaryResidual),
    leftBoundaryCompanionResidual: round(residuals.leftBoundaryCompanionResidual),
    rightBoundaryCompanionResidual: round(residuals.rightBoundaryCompanionResidual),
    sourceBoundaryResidual: round(residuals.sourceBoundaryResidual),
    maxFiniteFieldResidual: round(residuals.maxFiniteFieldResidual)
  };
}

function roundComplexVec3(value: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cround(value[0]), cround(value[1]), cround(value[2])];
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
