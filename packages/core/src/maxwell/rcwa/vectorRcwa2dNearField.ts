import type { PhysicsComplexVec3 } from "../../physics/fields";
import { isFiniteComplexVec3, poyntingFluxThroughNormal } from "../../physics/fields";
import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createFieldResidualArtifact,
  type FieldResidualArtifact
} from "../../validation/solverContracts";
import { cabs, cabs2, cadd, cconj, cdiv, cmul, cneg, complex, ccos, cround, cscale, csin, csqrt, csub, type Complex } from "../complex";
import { complexIndex, type MaxwellMaterialSample } from "../materials";
import { runPlanarTmm, type MaxwellPolarization, type PlanarTmmLayer, type PlanarTmmResult } from "../planarTmm";
import { complexExpI } from "./rcwaMath";
import {
  diagnoseVectorRcwa2dSourceDrivenOrderFields,
  type VectorRcwa2dSourceDrivenOrderFieldsDiagnostic,
  type VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dSourceDrivenOrderFields";
import {
  diagnoseVectorRcwa2dSourceProjection,
  type VectorRcwa2dSourceProjectionDiagnostic
} from "./vectorRcwa2dSourceProjection";

export type VectorRcwa2dNearFieldInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec;
  zSamplesM?: number[];
  xSampleCount?: number;
  ySampleCount?: number;
  tolerance?: number;
};

export type VectorRcwa2dNearFieldSpatialSample = {
  xM: number;
  yM: number;
  zM: number;
  normalizedX: number;
  normalizedY: number;
  normalizedZ: number;
  electricField: PhysicsComplexVec3;
  magneticField: PhysicsComplexVec3;
  poyntingFluxZ: number;
  electricTransversalityResidual: number;
  magneticTransversalityResidual: number;
};

export type VectorRcwa2dNearFieldPlane = {
  zM: number;
  normalizedZ: number;
  spatialSamples: VectorRcwa2dNearFieldSpatialSample[];
};

export type VectorRcwa2dNearFieldDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dNearFieldDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-near-field-monitor.v0";
  method: "homogeneous-source-driven-plane-wave-near-field-monitor" | "planar-tmm-backed-homogeneous-stack-near-field-monitor";
  sourceProjectionHash: string;
  sourceDrivenOrderFieldsHash: string;
  planarTmmReferenceHashes: { te: string; tm: string } | null;
  stackKind: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic["stackKind"];
  wavelengthM: number;
  periodXM: number;
  periodYM: number;
  totalThicknessM: number;
  harmonicCountX: number;
  harmonicCountY: number;
  incidentPowerFlux: number;
  incidentNormalizedK: PhysicsComplexVec3;
  zSamplesM: number[];
  xSampleCount: number;
  ySampleCount: number;
  planes: VectorRcwa2dNearFieldPlane[];
  residuals: {
    maxElectricTransversalityResidual: number;
    maxMagneticTransversalityResidual: number;
    maxFiniteFieldResidual: number;
    maxFluxConsistencyResidual: number;
    outputOrderFieldResidual: number | null;
    nonSelfStackProductionBlocker: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks" | "RCWA-300-vector-near-fields">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dNearFieldLimitations = [
  "This emits 2D vector near-field monitor samples for homogeneous source-driven self-stacks and TMM-backed homogeneous planar stacks.",
  "Self-stack samples are reconstructed from the physical coherent Jones plane wave; non-self homogeneous planar samples are reconstructed from TE/TM transfer-matrix internal fields with full complex E/H components and z-directed Poynting flux.",
  "Patterned 2D vector near fields remain diagnostic-only until modal near-field reconstruction and external 2D benchmark evidence validate patterned fields."
] as const;

export function diagnoseVectorRcwa2dNearField(input: VectorRcwa2dNearFieldInput): VectorRcwa2dNearFieldDiagnostic {
  const tolerance = input.tolerance ?? input.spec.sourceDrivenOrderFieldTolerance ?? input.spec.tolerance ?? 1e-9;
  const source = diagnoseVectorRcwa2dSourceProjection({
    ...input.spec.leftExterior,
    id: `${input.spec.id}-near-field-source-projection`,
    label: `${input.spec.label} near-field source projection`,
    incidentJones: input.spec.incidentJones,
    incidentHarmonicM: input.spec.incidentHarmonicM,
    incidentHarmonicN: input.spec.incidentHarmonicN,
    sourceProjectionTolerance: tolerance
  });
  const sourceOrders = diagnoseVectorRcwa2dSourceDrivenOrderFields({
    ...input.spec,
    sourceDrivenOrderFieldTolerance: tolerance,
    includeModeSortingEvidence: false
  });
  const planarReference = sourceOrders.stackKind === "homogeneous-stack"
    ? planarTmmNearFieldReference(input.spec, tolerance)
    : null;
  const totalThicknessM = input.spec.layers.reduce((sum, layer) => sum + layer.thicknessM, 0);
  const zSamplesM = normalizeZSamples(input.zSamplesM ?? defaultZSamples(totalThicknessM), totalThicknessM);
  const xSampleCount = normalizeSampleCount(input.xSampleCount ?? 2, "xSampleCount");
  const ySampleCount = normalizeSampleCount(input.ySampleCount ?? 2, "ySampleCount");
  const planes = zSamplesM.map((zM) => planarReference
    ? planarTmmNearFieldPlane(input.spec, planarReference, zM, totalThicknessM, xSampleCount, ySampleCount)
    : nearFieldPlane(input.spec, source, zM, totalThicknessM, xSampleCount, ySampleCount));
  const residuals = nearFieldResiduals(source, sourceOrders, planes, totalThicknessM, input.spec.leftExterior.wavelengthM, tolerance, planarReference !== null);
  const warnings = [
    ...source.warnings.map((warning) => `source: ${warning}`),
    ...sourceOrders.warnings.map((warning) => `orders: ${warning}`),
    ...residualWarnings(residuals, tolerance),
    ...stackKindWarnings(sourceOrders.stackKind, planarReference !== null)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dNearFieldDiagnostic.v1" as const,
    id: input.id,
    label: input.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-near-field-monitor.v0" as const,
    method: planarReference
      ? "planar-tmm-backed-homogeneous-stack-near-field-monitor" as const
      : "homogeneous-source-driven-plane-wave-near-field-monitor" as const,
    sourceProjectionHash: source.resultHash,
    sourceDrivenOrderFieldsHash: sourceOrders.resultHash,
    planarTmmReferenceHashes: planarReference ? {
      te: planarReference.te.tmm.resultHash,
      tm: planarReference.tm.tmm.resultHash
    } : null,
    stackKind: sourceOrders.stackKind,
    wavelengthM: input.spec.leftExterior.wavelengthM,
    periodXM: input.spec.leftExterior.periodXM,
    periodYM: input.spec.leftExterior.periodYM,
    totalThicknessM,
    harmonicCountX: input.spec.leftExterior.harmonicCountX,
    harmonicCountY: input.spec.leftExterior.harmonicCountY ?? input.spec.leftExterior.harmonicCountX,
    incidentPowerFlux: source.incidentPowerFlux,
    incidentNormalizedK: source.targetNormalizedK,
    zSamplesM,
    xSampleCount,
    ySampleCount,
    planes,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const,
      "RCWA-300-vector-near-fields" as const
    ],
    limitations: [...vectorRcwa2dNearFieldLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      incidentPowerFlux: round(draft.incidentPowerFlux),
      incidentNormalizedK: roundComplexVec3(draft.incidentNormalizedK),
      planes: draft.planes.map(roundPlane),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

export function createVectorRcwa2dNearFieldResidualArtifact(input: VectorRcwa2dNearFieldInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dNearField(input);
  const tolerance = input.tolerance ?? input.spec.sourceDrivenOrderFieldTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-2d-near-field-electric-transversality-residual",
        label: "2D vector near-field electric transversality residual",
        value: diagnostic.residuals.maxElectricTransversalityResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-2d-near-field-magnetic-transversality-residual",
        label: "2D vector near-field magnetic transversality residual",
        value: diagnostic.residuals.maxMagneticTransversalityResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-2d-near-field-finite-sample-residual",
        label: "2D vector near-field finite sample residual",
        value: diagnostic.residuals.maxFiniteFieldResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-2d-near-field-flux-consistency-residual",
        label: "2D vector near-field flux consistency residual",
        value: diagnostic.residuals.maxFluxConsistencyResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.outputOrderFieldResidual === null ? [] : [{
        id: "vector-2d-near-field-output-order-field-residual",
        label: "2D vector near-field output order-field residual",
        value: diagnostic.residuals.outputOrderFieldResidual,
        tolerance,
        unit: "field-amplitude"
      }]),
      ...(diagnostic.residuals.nonSelfStackProductionBlocker > 0 ? [{
        id: "vector-2d-near-field-nonself-stack-production-blocker",
        label: "Non-self homogeneous 2D vector near-field production blocker",
        value: diagnostic.residuals.nonSelfStackProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : []),
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-2d-near-field-patterned-production-blocker",
        label: "Patterned 2D vector near-field production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsFor(diagnostic)],
    warnings: diagnostic.warnings
  });
}

function nearFieldPlane(
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec,
  source: VectorRcwa2dSourceProjectionDiagnostic,
  zM: number,
  totalThicknessM: number,
  xSampleCount: number,
  ySampleCount: number
): VectorRcwa2dNearFieldPlane {
  return {
    zM,
    normalizedZ: totalThicknessM <= 0 ? 0 : zM / totalThicknessM,
    spatialSamples: Array.from({ length: xSampleCount * ySampleCount }, (_, index) => {
      const xIndex = index % xSampleCount;
      const yIndex = Math.floor(index / xSampleCount);
      const normalizedX = xIndex / xSampleCount;
      const normalizedY = yIndex / ySampleCount;
      const xM = normalizedX * spec.leftExterior.periodXM;
      const yM = normalizedY * spec.leftExterior.periodYM;
      return nearFieldSample(spec, source, xM, yM, zM, normalizedX, normalizedY, totalThicknessM);
    })
  };
}

type Matrix2 = [[Complex, Complex], [Complex, Complex]];
type FieldVector = [Complex, Complex];

type PlanarTmmNearFieldReference = {
  left: MaxwellMaterialSample;
  right: MaxwellMaterialSample;
  layers: PlanarTmmLayer[];
  te: {
    tmm: PlanarTmmResult;
    optics: PlanarLayerOptics[];
    substrateField: FieldVector;
  };
  tm: {
    tmm: PlanarTmmResult;
    optics: PlanarLayerOptics[];
    substrateField: FieldVector;
  };
};

type PlanarLayerOptics = {
  id: string;
  label: string;
  material: MaxwellMaterialSample;
  thicknessM: number;
  admittance: Complex;
  opticalPhaseFull: Complex;
};

function planarTmmNearFieldReference(
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec,
  tolerance: number
): PlanarTmmNearFieldReference | null {
  if ((spec.incidentHarmonicM ?? 0) !== 0 || (spec.incidentHarmonicN ?? 0) !== 0) return null;
  const left = homogeneousMaterial(spec.leftExterior);
  const right = homogeneousMaterial(spec.rightExterior);
  const layers = spec.layers.map((layer) => {
    const material = homogeneousMaterial(layer);
    return material ? {
      id: layer.id,
      label: layer.label,
      material,
      thicknessM: layer.thicknessM
    } : null;
  });
  if (!left || !right || layers.some((layer) => layer === null)) return null;
  const materialStack = [left, right, ...layers.map((layer) => layer!.material)];
  if (materialStack.some((material) => Math.abs(material.refractiveIndex.k) > tolerance)) return null;
  if (!sameMaterial(left, spec.leftExterior.superstrate)) return null;
  const planarLayers = layers as PlanarTmmLayer[];
  const te = planarTmmPolarizationReference(spec, left, right, planarLayers, "TE", tolerance);
  const tm = planarTmmPolarizationReference(spec, left, right, planarLayers, "TM", tolerance);
  return { left, right, layers: planarLayers, te, tm };
}

function planarTmmPolarizationReference(
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec,
  left: MaxwellMaterialSample,
  right: MaxwellMaterialSample,
  layers: PlanarTmmLayer[],
  polarization: MaxwellPolarization,
  tolerance: number
): PlanarTmmNearFieldReference["te"] {
  const tmm = runPlanarTmm({
    id: `${spec.id}-near-field-${polarization.toLowerCase()}-tmm`,
    label: `${spec.label} near-field ${polarization} TMM`,
    wavelengthM: spec.leftExterior.wavelengthM,
    angleRad: spec.leftExterior.thetaRad,
    polarization,
    incidentMedium: left,
    substrateMedium: right,
    layers,
    tolerance
  });
  const optics = planarLayerOptics(spec, layers, polarization);
  const leftIndex = tmmPropagationIndex(left);
  const rightIndex = tmmPropagationIndex(right);
  const substrateAdmittance = waveAdmittance(
    rightIndex,
    propagationCosine(rightIndex, leftIndex, Math.sin(spec.leftExterior.thetaRad)),
    polarization
  );
  return {
    tmm,
    optics,
    substrateField: [tmm.amplitudeTransmission, cmul(substrateAdmittance, tmm.amplitudeTransmission)]
  };
}

function planarLayerOptics(
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec,
  layers: readonly PlanarTmmLayer[],
  polarization: MaxwellPolarization
): PlanarLayerOptics[] {
  const incidentIndex = tmmPropagationIndex(homogeneousMaterial(spec.leftExterior) ?? spec.leftExterior.superstrate);
  const sinIncident = Math.sin(spec.leftExterior.thetaRad);
  return layers.map((layer) => {
    const n = tmmPropagationIndex(layer.material);
    const cosTheta = propagationCosine(n, incidentIndex, sinIncident);
    const admittance = waveAdmittance(n, cosTheta, polarization);
    return {
      id: layer.id,
      label: layer.label,
      material: layer.material,
      thicknessM: layer.thicknessM,
      admittance,
      opticalPhaseFull: cscale(cmul(n, cosTheta), (2 * Math.PI * layer.thicknessM) / spec.leftExterior.wavelengthM)
    };
  });
}

function planarTmmNearFieldPlane(
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec,
  reference: PlanarTmmNearFieldReference,
  zM: number,
  totalThicknessM: number,
  xSampleCount: number,
  ySampleCount: number
): VectorRcwa2dNearFieldPlane {
  return {
    zM,
    normalizedZ: totalThicknessM <= 0 ? 0 : zM / totalThicknessM,
    spatialSamples: Array.from({ length: xSampleCount * ySampleCount }, (_, index) => {
      const xIndex = index % xSampleCount;
      const yIndex = Math.floor(index / xSampleCount);
      const normalizedX = xIndex / xSampleCount;
      const normalizedY = yIndex / ySampleCount;
      const xM = normalizedX * spec.leftExterior.periodXM;
      const yM = normalizedY * spec.leftExterior.periodYM;
      return planarTmmNearFieldSample(spec, reference, xM, yM, zM, normalizedX, normalizedY, totalThicknessM);
    })
  };
}

function planarTmmNearFieldSample(
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec,
  reference: PlanarTmmNearFieldReference,
  xM: number,
  yM: number,
  zM: number,
  normalizedX: number,
  normalizedY: number,
  totalThicknessM: number
): VectorRcwa2dNearFieldSpatialSample {
  const te = planarScalarFieldAt(reference.te.optics, reference.te.substrateField, zM);
  const tm = planarScalarFieldAt(reference.tm.optics, reference.tm.substrateField, zM);
  const localMaterial = materialAtZ(reference, zM);
  const vectorField = planarScalarFieldsToVector({
    spec,
    material: localMaterial,
    teField: te,
    tmField: tm
  });
  const phase = lateralPhase(spec, xM, yM);
  const electricField = scaleComplexVec3(vectorField.electricField, phase);
  const magneticField = scaleComplexVec3(vectorField.magneticField, phase);
  return {
    xM,
    yM,
    zM,
    normalizedX,
    normalizedY,
    normalizedZ: totalThicknessM <= 0 ? 0 : zM / totalThicknessM,
    electricField,
    magneticField,
    poyntingFluxZ: poyntingFluxThroughNormal(electricField, magneticField, [0, 0, 1]),
    electricTransversalityResidual: 0,
    magneticTransversalityResidual: 0
  };
}

function planarScalarFieldsToVector(input: {
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec;
  material: MaxwellMaterialSample;
  teField: FieldVector;
  tmField: FieldVector;
}): { electricField: PhysicsComplexVec3; magneticField: PhysicsComplexVec3 } {
  const normalizedKx = Math.sin(input.spec.leftExterior.thetaRad) * Math.cos(input.spec.leftExterior.phiRad);
  const normalizedKy = Math.sin(input.spec.leftExterior.thetaRad) * Math.sin(input.spec.leftExterior.phiRad);
  const transverse = Math.hypot(normalizedKx, normalizedKy);
  const sBasis: PhysicsComplexVec3 = transverse <= 1e-14
    ? [complex(0), complex(1), complex(0)]
    : [complex(-normalizedKy / transverse), complex(normalizedKx / transverse), complex(0)];
  const tBasis: PhysicsComplexVec3 = transverse <= 1e-14
    ? [complex(1), complex(0), complex(0)]
    : [complex(normalizedKx / transverse), complex(normalizedKy / transverse), complex(0)];
  const index = propagationIndex(input.material);
  const epsilon = cmul(index, index);
  const teElectric = cmul(input.spec.incidentJones.s, cconj(input.teField[0]));
  const teMagneticTangential = cmul(input.spec.incidentJones.s, cconj(input.teField[1]));
  const tmMagneticS = cmul(input.spec.incidentJones.p, cconj(input.tmField[0]));
  const tmElectricTangential = cmul(input.spec.incidentJones.p, cconj(input.tmField[1]));
  const tmElectricZ = cscale(cdiv(tmMagneticS, epsilon), -transverse);
  return {
    electricField: addComplexVec3(
      scaleComplexVec3(sBasis, teElectric),
      addComplexVec3(scaleComplexVec3(tBasis, tmElectricTangential), [complex(0), complex(0), tmElectricZ])
    ),
    magneticField: addComplexVec3(
      addComplexVec3(scaleComplexVec3(tBasis, cscale(teMagneticTangential, -1)), [complex(0), complex(0), cscale(teElectric, transverse)]),
      scaleComplexVec3(sBasis, tmMagneticS)
    )
  };
}

function planarScalarFieldAt(layers: readonly PlanarLayerOptics[], substrateField: FieldVector, zM: number): FieldVector {
  const totalThicknessM = layers.reduce((sum, layer) => sum + layer.thicknessM, 0);
  if (zM >= totalThicknessM - 1e-18) return substrateField;
  const { layerIndex, depthM } = locateLayer(layers, zM);
  let matrix = identityMatrix();
  if (layerIndex >= 0) {
    const layer = layers[layerIndex]!;
    const remainingDepthM = Math.max(0, layer.thicknessM - depthM);
    const remainingDelta = cscale(layer.opticalPhaseFull, remainingDepthM / layer.thicknessM);
    matrix = multiplyMatrix(matrix, characteristicMatrix(remainingDelta, layer.admittance));
  }
  const start = layerIndex >= 0 ? layerIndex + 1 : 0;
  for (let i = start; i < layers.length; i += 1) {
    const layer = layers[i]!;
    matrix = multiplyMatrix(matrix, characteristicMatrix(layer.opticalPhaseFull, layer.admittance));
  }
  return multiplyMatrixVector(matrix, substrateField);
}

function locateLayer(layers: readonly PlanarLayerOptics[], zM: number): { layerIndex: number; depthM: number } {
  let positionM = 0;
  const epsilonM = 1e-18;
  for (let index = 0; index < layers.length; index += 1) {
    const layer = layers[index]!;
    const next = positionM + layer.thicknessM;
    if (zM < next - epsilonM) {
      return { layerIndex: index, depthM: Math.max(0, Math.min(layer.thicknessM, zM - positionM)) };
    }
    positionM = next;
  }
  return { layerIndex: -1, depthM: 0 };
}

function materialAtZ(reference: PlanarTmmNearFieldReference, zM: number): MaxwellMaterialSample {
  const located = locateLayer(reference.te.optics, zM);
  return located.layerIndex >= 0
    ? reference.layers[located.layerIndex]!.material
    : reference.right;
}

function nearFieldSample(
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec,
  source: VectorRcwa2dSourceProjectionDiagnostic,
  xM: number,
  yM: number,
  zM: number,
  normalizedX: number,
  normalizedY: number,
  totalThicknessM: number
): VectorRcwa2dNearFieldSpatialSample {
  const phase = spatialPhase(source.targetNormalizedK, xM, yM, zM, spec.leftExterior.wavelengthM);
  const electricField = scaleComplexVec3(source.targetElectricField, phase);
  const magneticField = scaleComplexVec3(source.targetMagneticField, phase);
  return {
    xM,
    yM,
    zM,
    normalizedX,
    normalizedY,
    normalizedZ: totalThicknessM <= 0 ? 0 : zM / totalThicknessM,
    electricField,
    magneticField,
    poyntingFluxZ: poyntingFluxThroughNormal(electricField, magneticField, [0, 0, 1]),
    electricTransversalityResidual: transversalityResidual(source.targetNormalizedK, electricField),
    magneticTransversalityResidual: transversalityResidual(source.targetNormalizedK, magneticField)
  };
}

function spatialPhase(k: PhysicsComplexVec3, xM: number, yM: number, zM: number, wavelengthM: number): Complex {
  const k0 = (2 * Math.PI) / wavelengthM;
  return complexExpI(cadd(cadd(cscale(k[0], k0 * xM), cscale(k[1], k0 * yM)), cscale(k[2], k0 * zM)));
}

function lateralPhase(spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec, xM: number, yM: number): Complex {
  const k0 = (2 * Math.PI) / spec.leftExterior.wavelengthM;
  const normalizedKx = Math.sin(spec.leftExterior.thetaRad) * Math.cos(spec.leftExterior.phiRad);
  const normalizedKy = Math.sin(spec.leftExterior.thetaRad) * Math.sin(spec.leftExterior.phiRad);
  return complexExpI(complex(k0 * (normalizedKx * xM + normalizedKy * yM)));
}

function addComplexVec3(left: PhysicsComplexVec3, right: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cadd(left[0], right[0]), cadd(left[1], right[1]), cadd(left[2], right[2])];
}

function scaleComplexVec3(field: PhysicsComplexVec3, scale: Complex): PhysicsComplexVec3 {
  return [cmul(field[0], scale), cmul(field[1], scale), cmul(field[2], scale)];
}

function normalizedKzForMaterial(material: MaxwellMaterialSample, normalizedKx: number, normalizedKy: number): Complex {
  const index = complexIndex(material);
  const propagation = complex(index.re, Math.abs(index.im));
  let value = csqrt(csub(cmul(propagation, propagation), complex(normalizedKx * normalizedKx + normalizedKy * normalizedKy)));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) value = cscale(value, -1);
  return value;
}

function propagationIndex(material: MaxwellMaterialSample): Complex {
  const index = complexIndex(material);
  return complex(index.re, Math.abs(index.im));
}

function tmmPropagationIndex(material: MaxwellMaterialSample): Complex {
  const index = complexIndex(material);
  return complex(index.re, -Math.abs(index.im));
}

function homogeneousMaterial(spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec["leftExterior"]): MaxwellMaterialSample | null {
  if (sameMaterial(spec.inclusionMaterial, spec.backgroundMaterial)) return spec.inclusionMaterial;
  if (approximately(spec.fillFactorX, 1) && approximately(spec.fillFactorY, 1)) return spec.inclusionMaterial;
  if (approximately(spec.fillFactorX, 0) || approximately(spec.fillFactorY, 0)) return spec.backgroundMaterial;
  return null;
}

function sameMaterial(a: MaxwellMaterialSample, b: MaxwellMaterialSample): boolean {
  return Math.abs(a.refractiveIndex.n - b.refractiveIndex.n) < 1e-14
    && Math.abs(a.refractiveIndex.k - b.refractiveIndex.k) < 1e-14;
}

function approximately(value: number, target: number): boolean {
  return Math.abs(value - target) < 1e-14;
}

function propagationCosine(nLayer: Complex, nIncident: Complex, sinIncident: number): Complex {
  const ratio = cdiv(cscale(nIncident, sinIncident), nLayer);
  const cosSquared = csub(complex(1), cmul(ratio, ratio));
  let cosTheta = csqrt(cosSquared);
  if (cosTheta.re < 0 || (Math.abs(cosTheta.re) < 1e-12 && cosTheta.im < 0)) cosTheta = cneg(cosTheta);
  return cosTheta;
}

function waveAdmittance(n: Complex, cosTheta: Complex, polarization: MaxwellPolarization): Complex {
  return polarization === "TE" ? cmul(n, cosTheta) : cdiv(cosTheta, n);
}

function characteristicMatrix(delta: Complex, admittance: Complex): Matrix2 {
  const cosDelta = ccos(delta);
  const iSinDelta = cmul(complex(0, 1), csin(delta));
  return [
    [cosDelta, cdiv(iSinDelta, admittance)],
    [cmul(iSinDelta, admittance), cosDelta]
  ];
}

function identityMatrix(): Matrix2 {
  return [
    [complex(1), complex(0)],
    [complex(0), complex(1)]
  ];
}

function multiplyMatrix(left: Matrix2, right: Matrix2): Matrix2 {
  return [
    [
      cadd(cmul(left[0][0], right[0][0]), cmul(left[0][1], right[1][0])),
      cadd(cmul(left[0][0], right[0][1]), cmul(left[0][1], right[1][1]))
    ],
    [
      cadd(cmul(left[1][0], right[0][0]), cmul(left[1][1], right[1][0])),
      cadd(cmul(left[1][0], right[0][1]), cmul(left[1][1], right[1][1]))
    ]
  ];
}

function multiplyMatrixVector(matrix: Matrix2, vector: FieldVector): FieldVector {
  return [
    cadd(cmul(matrix[0][0], vector[0]), cmul(matrix[0][1], vector[1])),
    cadd(cmul(matrix[1][0], vector[0]), cmul(matrix[1][1], vector[1]))
  ];
}

function nearFieldResiduals(
  source: VectorRcwa2dSourceProjectionDiagnostic,
  sourceOrders: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic,
  planes: readonly VectorRcwa2dNearFieldPlane[],
  totalThicknessM: number,
  wavelengthM: number,
  tolerance: number,
  planarTmmBacked: boolean
): VectorRcwa2dNearFieldDiagnostic["residuals"] {
  const allSamples = planes.flatMap((plane) => plane.spatialSamples);
  const maxElectricTransversalityResidual = allSamples.reduce((max, sample) => Math.max(max, sample.electricTransversalityResidual), 0);
  const maxMagneticTransversalityResidual = allSamples.reduce((max, sample) => Math.max(max, sample.magneticTransversalityResidual), 0);
  const maxFiniteFieldResidual = allSamples.some((sample) => !isFiniteComplexVec3(sample.electricField) || !isFiniteComplexVec3(sample.magneticField) || !Number.isFinite(sample.poyntingFluxZ)) ? 1 : 0;
  const fluxDenominator = Math.max(tolerance, Math.abs(source.incidentPowerFlux));
  const expectedFlux = planarTmmBacked
    ? source.incidentPowerFlux * sourceOrders.totals.transmittedPower
    : source.incidentPowerFlux;
  const maxFluxConsistencyResidual = allSamples.reduce(
    (max, sample) => Math.max(max, Math.abs(sample.poyntingFluxZ - expectedFlux) / fluxDenominator),
    0
  );
  const outputOrderFieldResidual = sourceOrders.stackKind === "homogeneous-self-stack"
    ? outputOrderResidual(source, sourceOrders, totalThicknessM, wavelengthM)
    : planarTmmBacked
      ? outputOrderResidualFromPlanes(sourceOrders, planes, totalThicknessM)
      : null;
  return {
    maxElectricTransversalityResidual,
    maxMagneticTransversalityResidual,
    maxFiniteFieldResidual,
    maxFluxConsistencyResidual,
    outputOrderFieldResidual,
    nonSelfStackProductionBlocker: sourceOrders.stackKind === "homogeneous-stack" && !planarTmmBacked ? 1 : 0,
    patternedProductionBlocker: sourceOrders.stackKind === "patterned-or-truncated-stack" ? 1 : 0
  };
}

function outputOrderResidual(
  source: VectorRcwa2dSourceProjectionDiagnostic,
  sourceOrders: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic,
  totalThicknessM: number,
  wavelengthM: number
): number {
  const transmitted = sourceOrders.transmittedOrders.find(
    (order) => order.m === source.incidentHarmonic.mx && order.n === source.incidentHarmonic.my
  );
  if (!transmitted) return Number.POSITIVE_INFINITY;
  const phase = spatialPhase(source.targetNormalizedK, 0, 0, totalThicknessM, wavelengthM);
  const outputElectric = scaleComplexVec3(source.targetElectricField, phase);
  const outputMagnetic = scaleComplexVec3(source.targetMagneticField, phase);
  return Math.max(
    complexVec3Residual(outputElectric, transmitted.electricField),
    complexVec3Residual(outputMagnetic, transmitted.magneticField)
  );
}

function outputOrderResidualFromPlanes(
  sourceOrders: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic,
  planes: readonly VectorRcwa2dNearFieldPlane[],
  totalThicknessM: number
): number {
  const outputPlane = planes.find((plane) => Math.abs(plane.zM - totalThicknessM) <= 1e-18) ?? planes[planes.length - 1];
  const outputSample = outputPlane?.spatialSamples[0];
  const transmitted = sourceOrders.transmittedOrders.find((order) => order.m === 0 && order.n === 0);
  if (!outputSample || !transmitted) return Number.POSITIVE_INFINITY;
  return Math.max(
    complexVec3Residual(outputSample.electricField, transmitted.electricField),
    complexVec3Residual(outputSample.magneticField, transmitted.magneticField)
  );
}

function transversalityResidual(k: PhysicsComplexVec3, field: PhysicsComplexVec3): number {
  return cabs(cadd(cadd(cmul(k[0], field[0]), cmul(k[1], field[1])), cmul(k[2], field[2])));
}

function complexVec3Residual(left: PhysicsComplexVec3, right: PhysicsComplexVec3): number {
  return Math.max(
    cabs(csub(left[0], right[0])),
    cabs(csub(left[1], right[1])),
    cabs(csub(left[2], right[2]))
  );
}

function electricIntensity(sample: VectorRcwa2dNearFieldSpatialSample): number {
  return sample.electricField.reduce((sum, value) => sum + cabs2(value), 0);
}

function magneticIntensity(sample: VectorRcwa2dNearFieldSpatialSample): number {
  return sample.magneticField.reduce((sum, value) => sum + cabs2(value), 0);
}

function normalizeZSamples(samples: readonly number[], totalThicknessM: number): number[] {
  if (samples.length === 0) throw new Error("2D vector near-field diagnostic requires at least one z sample");
  const min = 0;
  const max = Math.max(0, totalThicknessM);
  return [...new Set(samples.map((sample) => {
    if (!Number.isFinite(sample)) throw new Error("2D vector near-field z samples must be finite");
    return Math.min(max, Math.max(min, sample));
  }))].sort((a, b) => a - b);
}

function defaultZSamples(totalThicknessM: number): number[] {
  if (totalThicknessM <= 0) return [0];
  return [0, totalThicknessM / 2, totalThicknessM];
}

function normalizeSampleCount(value: number, label: string): number {
  if (!Number.isInteger(value) || value <= 0) throw new Error(`2D vector near-field ${label} must be a positive integer`);
  return value;
}

function residualWarnings(residuals: VectorRcwa2dNearFieldDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.maxElectricTransversalityResidual > tolerance) warnings.push(`2D vector near-field electric transversality residual ${residuals.maxElectricTransversalityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxMagneticTransversalityResidual > tolerance) warnings.push(`2D vector near-field magnetic transversality residual ${residuals.maxMagneticTransversalityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxFiniteFieldResidual > tolerance) warnings.push("2D vector near-field contains non-finite samples.");
  if (residuals.maxFluxConsistencyResidual > tolerance) warnings.push(`2D vector near-field flux consistency residual ${residuals.maxFluxConsistencyResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.outputOrderFieldResidual !== null && residuals.outputOrderFieldResidual > tolerance) warnings.push(`2D vector near-field output order-field residual ${residuals.outputOrderFieldResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function stackKindWarnings(kind: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic["stackKind"], planarTmmBacked: boolean): string[] {
  if (kind === "homogeneous-stack" && !planarTmmBacked) {
    return ["2D vector near fields for homogeneous non-self stacks remain diagnostic-only until modal or TMM-backed internal field reconstruction validates layer fields."];
  }
  if (kind === "patterned-or-truncated-stack") {
    return ["Patterned 2D vector near fields remain diagnostic-only until modal near-field reconstruction and external benchmarks validate patterned fields."];
  }
  return [];
}

function diagnosticsFor(diagnostic: VectorRcwa2dNearFieldDiagnostic) {
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: diagnostic.residuals.maxFluxConsistencyResidual,
    boundaryResidual: Math.max(
      diagnostic.residuals.maxElectricTransversalityResidual,
      diagnostic.residuals.maxMagneticTransversalityResidual,
      diagnostic.residuals.maxFiniteFieldResidual,
      diagnostic.residuals.outputOrderFieldResidual ?? 0
    ),
    harmonicTruncation: [diagnostic.harmonicCountX, diagnostic.harmonicCountY],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function roundPlane(plane: VectorRcwa2dNearFieldPlane): VectorRcwa2dNearFieldPlane {
  return {
    ...plane,
    zM: round(plane.zM),
    normalizedZ: round(plane.normalizedZ),
    spatialSamples: plane.spatialSamples.map(roundSample)
  };
}

function roundSample(sample: VectorRcwa2dNearFieldSpatialSample): VectorRcwa2dNearFieldSpatialSample {
  return {
    ...sample,
    xM: round(sample.xM),
    yM: round(sample.yM),
    zM: round(sample.zM),
    normalizedX: round(sample.normalizedX),
    normalizedY: round(sample.normalizedY),
    normalizedZ: round(sample.normalizedZ),
    electricField: roundComplexVec3(sample.electricField),
    magneticField: roundComplexVec3(sample.magneticField),
    poyntingFluxZ: round(sample.poyntingFluxZ),
    electricTransversalityResidual: round(sample.electricTransversalityResidual),
    magneticTransversalityResidual: round(sample.magneticTransversalityResidual)
  };
}

function roundComplexVec3(value: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cround(value[0]), cround(value[1]), cround(value[2])];
}

function roundResiduals(residuals: VectorRcwa2dNearFieldDiagnostic["residuals"]): VectorRcwa2dNearFieldDiagnostic["residuals"] {
  return {
    maxElectricTransversalityResidual: round(residuals.maxElectricTransversalityResidual),
    maxMagneticTransversalityResidual: round(residuals.maxMagneticTransversalityResidual),
    maxFiniteFieldResidual: round(residuals.maxFiniteFieldResidual),
    maxFluxConsistencyResidual: round(residuals.maxFluxConsistencyResidual),
    outputOrderFieldResidual: residuals.outputOrderFieldResidual === null ? null : round(residuals.outputOrderFieldResidual),
    nonSelfStackProductionBlocker: residuals.nonSelfStackProductionBlocker,
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}

export const vectorRcwa2dNearFieldSampleMetrics = {
  electricIntensity,
  magneticIntensity
};
