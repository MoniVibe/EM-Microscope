import type { PhysicsComplexVec3 } from "../../physics/fields";
import { poyntingFluxThroughNormal } from "../../physics/fields";
import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createFieldResidualArtifact,
  type FieldResidualArtifact
} from "../../validation/solverContracts";
import { cabs, cadd, cdiv, cis, cmul, complex, cround, cscale, csub, type Complex } from "../complex";
import { relativePermittivityFromIndex } from "../materials";
import type { MaxwellPolarization } from "../planarTmm";
import { complexExpI, type ComplexMatrix } from "./rcwaMath";
import {
  runRigorousRcwa1dStack,
  solveRigorousRcwa1dStackLayerFieldSolution,
  type RigorousRcwa1dStackComputedResult,
  type RigorousRcwa1dStackLayer,
  type RigorousRcwa1dStackLayerFieldLayerSolution,
  type RigorousRcwa1dStackLayerFieldSolution,
  type RigorousRcwa1dStackSpec
} from "./rigorousRcwa1dStack";

export type RigorousRcwa1dStackNearFieldMonitorPlane = {
  layerId: string;
  zOffsetM: number;
};

export type RigorousRcwa1dStackNearFieldInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dStackSpec;
  monitorPlanes?: RigorousRcwa1dStackNearFieldMonitorPlane[];
  xSampleCount?: number;
  tolerance?: number;
};

export type RigorousRcwa1dStackNearFieldSpatialSample = {
  xM: number;
  normalizedX: number;
  electricField: PhysicsComplexVec3;
  magneticField: PhysicsComplexVec3;
  poyntingFluxZ: number;
};

export type RigorousRcwa1dStackNearFieldPlane = {
  layerId: string;
  layerLabel: string;
  layerKind: RigorousRcwa1dStackLayer["kind"];
  layerIndex: number;
  zOffsetM: number;
  globalZM: number;
  normalizedLayerZ: number;
  normalizedStackZ: number;
  primaryTangentialHarmonics: Complex[];
  companionTangentialHarmonics: Complex[];
  longitudinalHarmonics: Complex[];
  spatialSamples: RigorousRcwa1dStackNearFieldSpatialSample[];
};

export type RigorousRcwa1dStackNearFieldDiagnostic = {
  schema: "emmicro.maxwell.rcwa.rigorous1dStackNearFieldDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rigorous-rcwa-1d.stack-near-field-monitor.v0";
  sourceResultHash: string;
  sourceStackMethod: RigorousRcwa1dStackComputedResult["scattering"]["method"];
  stackLayerFieldSolutionHash: string;
  polarization: MaxwellPolarization;
  wavelengthM: number;
  periodM: number;
  totalThicknessM: number;
  harmonicCount: number;
  layerCount: number;
  xSampleCount: number;
  monitorPlanes: RigorousRcwa1dStackNearFieldMonitorPlane[];
  planes: RigorousRcwa1dStackNearFieldPlane[];
  residuals: {
    leftBoundaryPrimaryResidual: number;
    rightBoundaryPrimaryResidual: number;
    leftBoundaryCompanionResidual: number;
    rightBoundaryCompanionResidual: number;
    maxInterfacePrimaryResidual: number;
    maxInterfaceCompanionResidual: number;
    stackOrderAmplitudeResidual: number;
    sourceBoundaryResidual: number;
    maxFiniteFieldResidual: number;
  };
  warnings: string[];
  limitations: string[];
  resultHash: string;
};

export type RigorousRcwa1dStackNearFieldResidualArtifactInput = RigorousRcwa1dStackNearFieldInput;

export const rigorousRcwa1dStackNearFieldLimitations = [
  "This emits finite 1D near-field monitor samples inside 1D stack layers from solved global modal-boundary coefficients.",
  "The monitor validates external stack boundaries and every internal layer interface in the tangential harmonic basis.",
  "For spacer-separated Redheffer stacks, it cross-checks the direct internal field reconstruction against the public stack order amplitudes.",
  "TE samples include Ey, Hx, and Hz; TM samples include Ex, Ez, and Hy using each layer's inverse-epsilon Fourier convolution.",
  "2D vector near fields, conical incidence, and substrate/superstrate monitor planes remain separately gated."
] as const;

export function diagnoseRigorousRcwa1dStackNearField(input: RigorousRcwa1dStackNearFieldInput): RigorousRcwa1dStackNearFieldDiagnostic {
  const result = runRigorousRcwa1dStack(input.spec);
  if (result.status !== "computed") throw new Error(`RCWA stack near-field diagnostic requires a computed stack: ${result.blockers.join("; ")}`);
  const fieldSolution = solveRigorousRcwa1dStackLayerFieldSolution(input.spec);
  const monitorPlanes = normalizeMonitorPlanes(fieldSolution, input.monitorPlanes);
  const xSampleCount = normalizeXSampleCount(input.xSampleCount ?? Math.max(3, fieldSolution.harmonicCount));
  const planes = monitorPlanes.map((plane) => nearFieldPlane(input.spec, fieldSolution, plane, xSampleCount));
  const residuals = boundaryResiduals(input.spec, result, fieldSolution, planes);
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-8;
  const residualWarningList = residualWarnings(residuals, tolerance);
  const warnings = [
    ...result.warnings.map((warning) => `${warning.code}: ${warning.message}`),
    ...residualWarningList
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.rigorous1dStackNearFieldDiagnostic.v1" as const,
    id: input.id,
    label: input.label,
    status: residualWarningList.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rigorous-rcwa-1d.stack-near-field-monitor.v0" as const,
    sourceResultHash: result.resultHash,
    sourceStackMethod: result.scattering.method,
    stackLayerFieldSolutionHash: fieldSolution.resultHash,
    polarization: input.spec.polarization,
    wavelengthM: input.spec.wavelengthM,
    periodM: input.spec.periodM,
    totalThicknessM: fieldSolution.totalThicknessM,
    harmonicCount: fieldSolution.harmonicCount,
    layerCount: fieldSolution.layers.length,
    xSampleCount,
    monitorPlanes,
    planes,
    residuals,
    warnings,
    limitations: [...rigorousRcwa1dStackNearFieldLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      monitorPlanes: draft.monitorPlanes.map((plane) => ({ ...plane, zOffsetM: round(plane.zOffsetM) })),
      planes: draft.planes.map(roundPlane),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

export function createRigorousRcwa1dStackNearFieldResidualArtifact(input: RigorousRcwa1dStackNearFieldResidualArtifactInput): FieldResidualArtifact {
  const diagnostic = diagnoseRigorousRcwa1dStackNearField(input);
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-8;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "rcwa-1d-stack-near-field-left-boundary-primary-residual",
        label: "1D stack RCWA near-field left boundary primary residual",
        value: diagnostic.residuals.leftBoundaryPrimaryResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "rcwa-1d-stack-near-field-right-boundary-primary-residual",
        label: "1D stack RCWA near-field right boundary primary residual",
        value: diagnostic.residuals.rightBoundaryPrimaryResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "rcwa-1d-stack-near-field-left-boundary-companion-residual",
        label: "1D stack RCWA near-field left boundary companion residual",
        value: diagnostic.residuals.leftBoundaryCompanionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "rcwa-1d-stack-near-field-right-boundary-companion-residual",
        label: "1D stack RCWA near-field right boundary companion residual",
        value: diagnostic.residuals.rightBoundaryCompanionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "rcwa-1d-stack-near-field-interface-primary-residual",
        label: "1D stack RCWA near-field interface primary residual",
        value: diagnostic.residuals.maxInterfacePrimaryResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "rcwa-1d-stack-near-field-interface-companion-residual",
        label: "1D stack RCWA near-field interface companion residual",
        value: diagnostic.residuals.maxInterfaceCompanionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "rcwa-1d-stack-near-field-stack-order-amplitude-residual",
        label: "1D stack RCWA near-field stack order amplitude residual",
        value: diagnostic.residuals.stackOrderAmplitudeResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "rcwa-1d-stack-near-field-finite-sample-residual",
        label: "1D stack RCWA near-field finite sample residual",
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
  spec: RigorousRcwa1dStackSpec,
  solution: RigorousRcwa1dStackLayerFieldSolution,
  monitorPlane: RigorousRcwa1dStackNearFieldMonitorPlane,
  xSampleCount: number
): RigorousRcwa1dStackNearFieldPlane {
  const layerIndex = solution.layers.findIndex((layer) => layer.id === monitorPlane.layerId);
  if (layerIndex < 0) throw new Error(`unknown RCWA stack near-field monitor layer ${monitorPlane.layerId}`);
  const layer = solution.layers[layerIndex]!;
  const primaryTangentialHarmonics = layerPrimaryTangentialHarmonics(solution, layer, monitorPlane.zOffsetM);
  const companionTangentialHarmonics = layerCompanionTangentialHarmonics(solution, layer, monitorPlane.zOffsetM);
  const longitudinalHarmonics = spec.polarization === "TE"
    ? primaryTangentialHarmonics.map((value, index) => cscale(value, solution.normalizedKx[index]!))
    : tmLongitudinalElectricHarmonics(layer.inverseEpsilonConvolution, solution.normalizedKx, primaryTangentialHarmonics);
  const globalZM = layer.zStartM + monitorPlane.zOffsetM;
  return {
    layerId: layer.id,
    layerLabel: layer.label,
    layerKind: layer.kind,
    layerIndex,
    zOffsetM: monitorPlane.zOffsetM,
    globalZM,
    normalizedLayerZ: monitorPlane.zOffsetM / Math.max(1e-30, layer.thicknessM),
    normalizedStackZ: globalZM / Math.max(1e-30, solution.totalThicknessM),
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

function layerPrimaryTangentialHarmonics(
  solution: RigorousRcwa1dStackLayerFieldSolution,
  layer: RigorousRcwa1dStackLayerFieldLayerSolution,
  zOffsetM: number
): Complex[] {
  return modalSum(solution, layer, zOffsetM, layer.electricEigenvectors, 1);
}

function layerCompanionTangentialHarmonics(
  solution: RigorousRcwa1dStackLayerFieldSolution,
  layer: RigorousRcwa1dStackLayerFieldLayerSolution,
  zOffsetM: number
): Complex[] {
  return modalSum(solution, layer, zOffsetM, layer.layerAdmittance, -1);
}

function modalSum(
  solution: RigorousRcwa1dStackLayerFieldSolution,
  layer: RigorousRcwa1dStackLayerFieldLayerSolution,
  zOffsetM: number,
  basis: readonly (readonly Complex[])[],
  backwardSign: 1 | -1
): Complex[] {
  const k0 = (2 * Math.PI) / solution.wavelengthM;
  const output = Array.from({ length: solution.normalizedKx.length }, () => complex(0));
  for (let harmonic = 0; harmonic < output.length; harmonic += 1) {
    let sum = complex(0);
    for (let mode = 0; mode < layer.layerQ.length; mode += 1) {
      const forwardPhase = complexExpI(cscale(layer.layerQ[mode]!, k0 * zOffsetM));
      const backwardPhase = complexExpI(cscale(layer.layerQ[mode]!, k0 * (layer.thicknessM - zOffsetM)));
      const forward = cmul(layer.forwardModalAmplitudes[mode]!, forwardPhase);
      const backward = cscale(cmul(layer.backwardModalAmplitudes[mode]!, backwardPhase), backwardSign);
      sum = cadd(sum, cmul(basis[harmonic]![mode]!, cadd(forward, backward)));
    }
    output[harmonic] = sum;
  }
  return output;
}

function tmLongitudinalElectricHarmonics(
  inverseEpsilonConvolution: ComplexMatrix,
  normalizedKx: readonly number[],
  primaryTangentialHarmonics: readonly Complex[]
): Complex[] {
  return inverseEpsilonConvolution.map((row) => {
    let sum = complex(0);
    for (let col = 0; col < row.length; col += 1) {
      sum = cadd(sum, cmul(row[col]!, cscale(primaryTangentialHarmonics[col]!, -normalizedKx[col]!)));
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
  spec: RigorousRcwa1dStackSpec,
  result: RigorousRcwa1dStackComputedResult,
  solution: RigorousRcwa1dStackLayerFieldSolution,
  planes: readonly RigorousRcwa1dStackNearFieldPlane[]
): RigorousRcwa1dStackNearFieldDiagnostic["residuals"] {
  const first = solution.layers[0]!;
  const last = solution.layers[solution.layers.length - 1]!;
  const leftPrimary = layerPrimaryTangentialHarmonics(solution, first, 0);
  const rightPrimary = layerPrimaryTangentialHarmonics(solution, last, last.thicknessM);
  const leftCompanion = layerCompanionTangentialHarmonics(solution, first, 0);
  const rightCompanion = layerCompanionTangentialHarmonics(solution, last, last.thicknessM);
  const leftExpectedPrimary = solution.leftOutgoing.map((value, index) => cadd(value, index === solution.incidentOrderIndex ? complex(1) : complex(0)));
  const rightExpectedPrimary = solution.rightOutgoing;
  const leftExpectedCompanion = solution.leftOutgoing.map((value, index) => {
    const incident = index === solution.incidentOrderIndex ? complex(1) : complex(0);
    return externalCompanion(spec, spec.superstrate, solution.normalizedKx[index]!, csub(incident, value));
  });
  const rightExpectedCompanion = solution.rightOutgoing.map((value, index) => externalCompanion(spec, spec.substrate, solution.normalizedKx[index]!, value));
  const interfaceResidual = maxInterfaceResidual(solution);
  return {
    leftBoundaryPrimaryResidual: maxVectorResidual(leftPrimary, leftExpectedPrimary),
    rightBoundaryPrimaryResidual: maxVectorResidual(rightPrimary, rightExpectedPrimary),
    leftBoundaryCompanionResidual: maxVectorResidual(leftCompanion, leftExpectedCompanion),
    rightBoundaryCompanionResidual: maxVectorResidual(rightCompanion, rightExpectedCompanion),
    maxInterfacePrimaryResidual: interfaceResidual.primary,
    maxInterfaceCompanionResidual: interfaceResidual.companion,
    stackOrderAmplitudeResidual: stackOrderAmplitudeResidual(result, solution),
    sourceBoundaryResidual: solution.boundaryResidual.maxRelativeResidual,
    maxFiniteFieldResidual: maxFiniteFieldResidual(planes)
  };
}

function stackOrderAmplitudeResidual(
  result: RigorousRcwa1dStackComputedResult,
  solution: RigorousRcwa1dStackLayerFieldSolution
): number {
  let residual = 0;
  for (let index = 0; index < result.orders.length; index += 1) {
    const order = result.orders[index]!;
    residual = Math.max(residual, cabs(csub(solution.leftOutgoing[index]!, order.reflectedAmplitude)));
    residual = Math.max(residual, cabs(csub(solution.rightOutgoing[index]!, order.transmittedAmplitude)));
  }
  return residual;
}

function maxInterfaceResidual(solution: RigorousRcwa1dStackLayerFieldSolution): { primary: number; companion: number } {
  let primary = 0;
  let companion = 0;
  for (let layerIndex = 0; layerIndex < solution.layers.length - 1; layerIndex += 1) {
    const left = solution.layers[layerIndex]!;
    const right = solution.layers[layerIndex + 1]!;
    primary = Math.max(
      primary,
      maxVectorResidual(
        layerPrimaryTangentialHarmonics(solution, left, left.thicknessM),
        layerPrimaryTangentialHarmonics(solution, right, 0)
      )
    );
    companion = Math.max(
      companion,
      maxVectorResidual(
        layerCompanionTangentialHarmonics(solution, left, left.thicknessM),
        layerCompanionTangentialHarmonics(solution, right, 0)
      )
    );
  }
  return { primary, companion };
}

function externalCompanion(
  spec: RigorousRcwa1dStackSpec,
  material: RigorousRcwa1dStackSpec["superstrate"],
  normalizedKx: number,
  amplitude: Complex
): Complex {
  const q = externalKz(material, normalizedKx);
  if (spec.polarization === "TE") return cmul(q, amplitude);
  return cmul(cdiv(q, relativePermittivityFromIndex(material.refractiveIndex)), amplitude);
}

function externalKz(material: RigorousRcwa1dStackSpec["superstrate"], normalizedKx: number): Complex {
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

function maxFiniteFieldResidual(planes: readonly RigorousRcwa1dStackNearFieldPlane[]): number {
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

function normalizeMonitorPlanes(
  solution: RigorousRcwa1dStackLayerFieldSolution,
  requested: readonly RigorousRcwa1dStackNearFieldMonitorPlane[] | undefined
): RigorousRcwa1dStackNearFieldMonitorPlane[] {
  const output: RigorousRcwa1dStackNearFieldMonitorPlane[] = [];
  for (const layer of solution.layers) {
    output.push({ layerId: layer.id, zOffsetM: 0 });
    output.push({ layerId: layer.id, zOffsetM: layer.thicknessM / 2 });
    output.push({ layerId: layer.id, zOffsetM: layer.thicknessM });
  }
  for (const plane of requested ?? []) output.push(plane);
  const layerOrder = new Map(solution.layers.map((layer, index) => [layer.id, index]));
  const byKey = new Map<string, RigorousRcwa1dStackNearFieldMonitorPlane>();
  for (const plane of output) {
    const layer = solution.layers.find((candidate) => candidate.id === plane.layerId);
    if (!layer) throw new Error(`unknown RCWA stack near-field monitor layer ${plane.layerId}`);
    if (!Number.isFinite(plane.zOffsetM) || plane.zOffsetM < -1e-15 || plane.zOffsetM > layer.thicknessM + 1e-15) {
      throw new Error("RCWA stack near-field monitor zOffsetM must lie inside its layer");
    }
    const zOffsetM = Math.min(layer.thicknessM, Math.max(0, plane.zOffsetM));
    byKey.set(`${plane.layerId}:${zOffsetM.toExponential(15)}`, { layerId: plane.layerId, zOffsetM });
  }
  return [...byKey.values()].sort((left, right) => {
    const layerDelta = (layerOrder.get(left.layerId) ?? 0) - (layerOrder.get(right.layerId) ?? 0);
    return layerDelta === 0 ? left.zOffsetM - right.zOffsetM : layerDelta;
  });
}

function normalizeXSampleCount(count: number): number {
  if (!Number.isFinite(count) || count < 1) throw new Error("1D RCWA stack near-field xSampleCount must be positive");
  return Math.max(1, Math.round(count));
}

function residualWarnings(residuals: RigorousRcwa1dStackNearFieldDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  for (const [label, value] of Object.entries(residuals)) {
    if (value > tolerance) warnings.push(`1D stack near-field ${label} ${value.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  return warnings;
}

function diagnosticsFor(diagnostic: RigorousRcwa1dStackNearFieldDiagnostic) {
  const truncationOrder = Math.floor(diagnostic.harmonicCount / 2);
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: diagnostic.residuals.sourceBoundaryResidual,
    boundaryResidual: Math.max(
      diagnostic.residuals.leftBoundaryPrimaryResidual,
      diagnostic.residuals.rightBoundaryPrimaryResidual,
      diagnostic.residuals.leftBoundaryCompanionResidual,
      diagnostic.residuals.rightBoundaryCompanionResidual,
      diagnostic.residuals.maxInterfacePrimaryResidual,
      diagnostic.residuals.maxInterfaceCompanionResidual,
      diagnostic.residuals.stackOrderAmplitudeResidual
    ),
    harmonicTruncation: [-truncationOrder, truncationOrder],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function roundPlane(plane: RigorousRcwa1dStackNearFieldPlane): RigorousRcwa1dStackNearFieldPlane {
  return {
    ...plane,
    zOffsetM: round(plane.zOffsetM),
    globalZM: round(plane.globalZM),
    normalizedLayerZ: round(plane.normalizedLayerZ),
    normalizedStackZ: round(plane.normalizedStackZ),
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

function roundResiduals(residuals: RigorousRcwa1dStackNearFieldDiagnostic["residuals"]): RigorousRcwa1dStackNearFieldDiagnostic["residuals"] {
  return {
    leftBoundaryPrimaryResidual: round(residuals.leftBoundaryPrimaryResidual),
    rightBoundaryPrimaryResidual: round(residuals.rightBoundaryPrimaryResidual),
    leftBoundaryCompanionResidual: round(residuals.leftBoundaryCompanionResidual),
    rightBoundaryCompanionResidual: round(residuals.rightBoundaryCompanionResidual),
    maxInterfacePrimaryResidual: round(residuals.maxInterfacePrimaryResidual),
    maxInterfaceCompanionResidual: round(residuals.maxInterfaceCompanionResidual),
    stackOrderAmplitudeResidual: round(residuals.stackOrderAmplitudeResidual),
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
