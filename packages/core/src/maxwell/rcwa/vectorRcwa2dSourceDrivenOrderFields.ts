import type { PhysicsComplexVec3 } from "../../physics/fields";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cadd, cconj, cdiv, cmul, complex, cround, cscale, csqrt, csub, type Complex } from "../complex";
import { complexIndex, type MaxwellMaterialSample } from "../materials";
import {
  createRectangularHarmonicLattice2D,
  isPropagatingKz2D,
  normalizedTransverseWavevectors2D,
  type RcwaHarmonicLattice2D
} from "./harmonics2d";
import type { ComplexMatrix } from "./rcwaMath";
import { multiplyComplexMatrices } from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnostic,
  type VectorRcwa2dAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dAdmittanceBasis";
import type { JonesVector2, RcwaJonesMatrix2 } from "./vectorRcwa2dJonesPlanar";
import { runVectorRcwa2dJonesPlanar, type VectorRcwa2dJonesPlanarResult } from "./vectorRcwa2dJonesPlanar";
import type { VectorRcwa2dOrderField } from "./vectorRcwa2dOrderFields";
import { diagnoseVectorRcwa2dPowerPortStackNormalizationFromDiagnostics } from "./vectorRcwa2dPowerPortNormalization";
import {
  diagnoseVectorRcwa2dSourceProjection,
  type VectorRcwa2dSourceProjectionDiagnostic
} from "./vectorRcwa2dSourceProjection";
import {
  diagnoseVectorRcwa2dStackSMatrix,
  type VectorRcwa2dStackSMatrixDiagnostic,
  type VectorRcwa2dStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dStackSMatrix";

export type VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec = VectorRcwa2dStackSMatrixDiagnosticSpec & {
  incidentJones: JonesVector2;
  incidentHarmonicM?: number;
  incidentHarmonicN?: number;
  sourceDrivenOrderFieldTolerance?: number;
};

export type VectorRcwa2dSourceDrivenOrderFieldsDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dSourceDrivenOrderFieldsDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-source-driven-order-fields-diagnostic.v0";
  method: "physical-source-projection-stack-smatrix-order-fields";
  stackSMatrixHash: string;
  stackModeSortingHashes: string[];
  sourceProjectionHash: string;
  powerPortStackNormalizationHash: string;
  planarJonesReferenceHash: string | null;
  stackKind: VectorRcwa2dStackSMatrixDiagnostic["stackKind"];
  vectorBlockSize: number;
  scalarHarmonicCount: number;
  lattice: RcwaHarmonicLattice2D;
  incidentJones: JonesVector2;
  incidentPowerFlux: number;
  reflectedOrders: VectorRcwa2dOrderField[];
  transmittedOrders: VectorRcwa2dOrderField[];
  totals: {
    reflectedPower: number;
    transmittedPower: number;
    rawAbsorbance: number;
    energyBalanceResidual: number;
  };
  residuals: {
    sourceProjectionResidual: number;
    powerPortAmplitudeResidual: number;
    stackModeSortingPermutationResidual: number | null;
    stackModeSortingEigenResidual: number | null;
    stackModeSortingHomogeneousTwoModesResidual: number | null;
    stackModeSortingHomogeneousSpectrumMatchingResidual: number | null;
    maxOrderTransversalityResidual: number;
    selfStackReflectedPowerResidual: number | null;
    selfStackTransmittedPowerResidual: number | null;
    selfStackEnergyResidual: number | null;
    planarJonesPowerResidual: number | null;
    planarJonesFieldResidual: number | null;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-238-physical-source-projection" | "RCWA-240-patterned-order-fields" | "RCWA-245-order-field-validation" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dSourceDrivenOrderFieldsLimitations = [
  "This drives the 2D vector stack S-matrix with a physical coherent Jones source projected into the modal basis and can carry the stack mode-sorting evidence used by the modal cascade.",
  "The homogeneous self-stack path validates physical reflected/transmitted order E/H fields, raw-vs-power-normalized source-to-stack amplitudes, zero reflection, flux closure, and k dot E/k dot H transversality.",
  "Homogeneous stacks are checked against the planar Jones/TMM oracle for zero-order R/T/A powers; lossless homogeneous stacks with the source medium matching the declared superstrate also validate phase-aligned complex E/H planar-order fields.",
  "Patterned source-driven order fields remain diagnostic-only until Li-factorized mode tracking and external 2D benchmark evidence validate patterned modal/order mappings."
] as const;

export function diagnoseVectorRcwa2dSourceDrivenOrderFields(
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec
): VectorRcwa2dSourceDrivenOrderFieldsDiagnostic {
  const stack = diagnoseVectorRcwa2dStackSMatrix({
    ...spec,
    includeModeSortingEvidence: spec.includeModeSortingEvidence ?? true
  });
  const source = diagnoseVectorRcwa2dSourceProjection({
    ...spec.leftExterior,
    id: `${spec.id}-source-projection`,
    label: `${spec.label} source projection`,
    incidentJones: spec.incidentJones,
    incidentHarmonicM: spec.incidentHarmonicM,
    incidentHarmonicN: spec.incidentHarmonicN,
    sourceProjectionTolerance: spec.sourceDrivenOrderFieldTolerance ?? spec.tolerance
  });
  const leftBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.leftExterior);
  const rightBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.rightExterior);
  validateCompatibleSize(stack.vectorBlockSize, source.vectorBlockSize, leftBasis.vectorBlockSize, rightBasis.vectorBlockSize);
  const tolerance = spec.sourceDrivenOrderFieldTolerance ?? spec.tolerance ?? 1e-9;
  const powerPort = diagnoseVectorRcwa2dPowerPortStackNormalizationFromDiagnostics({
    id: `${spec.id}-power-port-stack`,
    label: `${spec.label} power-port stack`,
    stack,
    leftBasis,
    rightBasis,
    powerTolerance: tolerance
  });
  const reflectedAmplitudes = multiplyMatrixVector(stack.scattering.s11, source.modalAmplitudes);
  const transmittedAmplitudes = multiplyMatrixVector(stack.scattering.s21, source.modalAmplitudes);
  const normalizedSourceAmplitudes = multiplyMatrixVector(powerPort.matrices.inverseLeftBasisTransform, source.modalAmplitudes);
  const powerPortReflectedAmplitudes = multiplyMatrixVector(
    powerPort.matrices.leftBasisTransform,
    multiplyMatrixVector(powerPort.powerNormalizedScattering.s11, normalizedSourceAmplitudes)
  );
  const powerPortTransmittedAmplitudes = multiplyMatrixVector(
    powerPort.matrices.rightBasisTransform,
    multiplyMatrixVector(powerPort.powerNormalizedScattering.s21, normalizedSourceAmplitudes)
  );
  const reflectedTransverse = reconstructPhysicalTransverseFields(leftBasis, reflectedAmplitudes, "reflection");
  const transmittedTransverse = reconstructPhysicalTransverseFields(rightBasis, transmittedAmplitudes, "transmission");
  const lattice = createRectangularHarmonicLattice2D({
    countX: spec.leftExterior.harmonicCountX,
    countY: spec.leftExterior.harmonicCountY ?? spec.leftExterior.harmonicCountX
  });
  const transverse = normalizedTransverseWavevectors2D({
    lattice,
    wavelengthM: spec.leftExterior.wavelengthM,
    periodXM: spec.leftExterior.periodXM,
    periodYM: spec.leftExterior.periodYM,
    incidentIndex: spec.leftExterior.superstrate.refractiveIndex.n,
    thetaRad: spec.leftExterior.thetaRad,
    phiRad: spec.leftExterior.phiRad
  });
  const leftMaterial = homogeneousMaterial(spec.leftExterior);
  const rightMaterial = homogeneousMaterial(spec.rightExterior);
  const incidentPowerFlux = Math.max(tolerance, source.incidentPowerFlux);
  const reflectedOrders = lattice.harmonics.map((harmonic) => orderFieldFor({
    harmonic,
    transverseKx: transverse[harmonic.index]!.normalizedKx,
    transverseKy: transverse[harmonic.index]!.normalizedKy,
    direction: "reflection" as const,
    material: leftMaterial,
    transverseFields: reflectedTransverse,
    incidentPowerFlux
  }));
  const transmittedOrders = lattice.harmonics.map((harmonic) => orderFieldFor({
    harmonic,
    transverseKx: transverse[harmonic.index]!.normalizedKx,
    transverseKy: transverse[harmonic.index]!.normalizedKy,
    direction: "transmission" as const,
    material: rightMaterial,
    transverseFields: transmittedTransverse,
    incidentPowerFlux
  }));
  const reflectedPower = reflectedOrders.reduce((sum, order) => sum + order.powerFraction, 0);
  const transmittedPower = transmittedOrders.reduce((sum, order) => sum + order.powerFraction, 0);
  const rawAbsorbance = 1 - reflectedPower - transmittedPower;
  const totals = {
    reflectedPower,
    transmittedPower,
    rawAbsorbance,
    energyBalanceResidual: Math.abs(reflectedPower + transmittedPower + Math.max(0, rawAbsorbance) - 1)
  };
  const maxOrderTransversalityResidual = Math.max(
    ...reflectedOrders.map((order) => order.transversalityResidual),
    ...transmittedOrders.map((order) => order.transversalityResidual)
  );
  const planarJonesMaterials = sourceDrivenPlanarJonesMaterials(spec);
  const planarJonesReference = planarJonesMaterials ? sourceDrivenPlanarJonesReference(spec, planarJonesMaterials) : null;
  const planarJonesResiduals = planarJonesReference
    ? planarJonesResidualsFor({
        reference: planarJonesReference,
        totals,
        reflectedOrders,
        transmittedOrders,
        leftMaterial: planarJonesMaterials!.left,
        rightMaterial: planarJonesMaterials!.right,
        fieldComparable: losslessPlanarJonesFieldsComparable(spec, planarJonesMaterials!, tolerance)
      })
    : { planarJonesPowerResidual: null, planarJonesFieldResidual: null };
  const residuals = {
    sourceProjectionResidual: source.residuals.combinedBoundaryProjectionResidual,
    powerPortAmplitudeResidual: Math.max(
      complexVectorResidual(reflectedAmplitudes, powerPortReflectedAmplitudes),
      complexVectorResidual(transmittedAmplitudes, powerPortTransmittedAmplitudes)
    ),
    stackModeSortingPermutationResidual: stack.modeSortingHashes.length ? stack.residuals.maxModeSortingPermutationResidual : null,
    stackModeSortingEigenResidual: stack.modeSortingHashes.length ? stack.residuals.maxModeSortingEigenResidual : null,
    stackModeSortingHomogeneousTwoModesResidual: stack.modeSortingHashes.length ? stack.residuals.maxModeSortingHomogeneousTwoModesResidual : null,
    stackModeSortingHomogeneousSpectrumMatchingResidual: stack.modeSortingHashes.length ? stack.residuals.maxModeSortingHomogeneousSpectrumMatchingResidual : null,
    maxOrderTransversalityResidual,
    selfStackReflectedPowerResidual: stack.stackKind === "homogeneous-self-stack" ? reflectedPower : null,
    selfStackTransmittedPowerResidual: stack.stackKind === "homogeneous-self-stack" ? Math.abs(transmittedPower - 1) : null,
    selfStackEnergyResidual: stack.stackKind === "homogeneous-self-stack" ? totals.energyBalanceResidual : null,
    ...planarJonesResiduals,
    patternedProductionBlocker: stack.stackKind === "patterned-or-truncated-stack" ? 1 : 0
  };
  const warnings = [
    ...stack.warnings,
    ...source.warnings.map((warning) => `source: ${warning}`),
    ...materialWarnings("left", leftMaterial),
    ...materialWarnings("right", rightMaterial),
    ...residualWarnings(residuals, tolerance),
    ...patternedWarnings(stack.stackKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dSourceDrivenOrderFieldsDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-source-driven-order-fields-diagnostic.v0" as const,
    method: "physical-source-projection-stack-smatrix-order-fields" as const,
    stackSMatrixHash: stack.resultHash,
    stackModeSortingHashes: stack.modeSortingHashes,
    sourceProjectionHash: source.resultHash,
    powerPortStackNormalizationHash: powerPort.resultHash,
    planarJonesReferenceHash: planarJonesReference?.resultHash ?? null,
    stackKind: stack.stackKind,
    vectorBlockSize: stack.vectorBlockSize,
    scalarHarmonicCount: lattice.count,
    lattice,
    incidentJones: spec.incidentJones,
    incidentPowerFlux,
    reflectedOrders,
    transmittedOrders,
    totals,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-238-physical-source-projection" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-245-order-field-validation" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dSourceDrivenOrderFieldsLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      incidentJones: roundJones(draft.incidentJones),
      incidentPowerFlux: round(draft.incidentPowerFlux),
      reflectedOrders: draft.reflectedOrders.map(roundOrder),
      transmittedOrders: draft.transmittedOrders.map(roundOrder),
      totals: roundTotals(draft.totals),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function validateCompatibleSize(stack: number, source: number, left: number, right: number): void {
  if (stack !== source || stack !== left || stack !== right) {
    throw new Error(`2D source-driven order fields require matching modal sizes, got ${source}, ${left}, ${stack}, ${right}`);
  }
}

function reconstructPhysicalTransverseFields(
  basis: VectorRcwa2dAdmittanceBasisDiagnostic,
  amplitudes: readonly Complex[],
  direction: "reflection" | "transmission"
): { electric: Complex[]; magnetic: Complex[] } {
  const magneticSign = direction === "reflection" ? 1 : -1;
  return {
    electric: multiplyMatrixVector(basis.matrices.electricBoundaryBasis, amplitudes),
    magnetic: multiplyMatrixVector(basis.matrices.magneticBoundaryBasis, amplitudes).map((value) => cscale(value, magneticSign))
  };
}

function orderFieldFor(input: {
  harmonic: { mx: number; my: number; index: number };
  transverseKx: number;
  transverseKy: number;
  direction: "reflection" | "transmission";
  material: MaxwellMaterialSample | null;
  transverseFields: { electric: Complex[]; magnetic: Complex[] };
  incidentPowerFlux: number;
}): VectorRcwa2dOrderField {
  const scalarSize = input.transverseFields.electric.length / 2;
  const kzMagnitude = input.material
    ? normalizedKzForMaterial(input.material, input.transverseKx, input.transverseKy)
    : complex(0);
  const directionSign = input.direction === "reflection" ? -1 : 1;
  const signedKz = cscale(kzMagnitude, directionSign);
  const ex = input.transverseFields.electric[input.harmonic.index]!;
  const ey = input.transverseFields.electric[input.harmonic.index + scalarSize]!;
  const hx = input.transverseFields.magnetic[input.harmonic.index]!;
  const hy = input.transverseFields.magnetic[input.harmonic.index + scalarSize]!;
  const ez = longitudinalComponent(input.transverseKx, input.transverseKy, signedKz, ex, ey);
  const hz = longitudinalComponent(input.transverseKx, input.transverseKy, signedKz, hx, hy);
  const electricField: PhysicsComplexVec3 = [ex, ey, ez];
  const magneticField: PhysicsComplexVec3 = [hx, hy, hz];
  const powerFlux = poyntingFluxZ(ex, ey, hx, hy);
  return {
    m: input.harmonic.mx,
    n: input.harmonic.my,
    harmonicIndex: input.harmonic.index,
    direction: input.direction,
    normalizedK: [complex(input.transverseKx), complex(input.transverseKy), signedKz],
    electricField,
    magneticField,
    powerFlux,
    powerFraction: Math.abs(powerFlux) / input.incidentPowerFlux,
    propagating: isPropagatingKz2D(kzMagnitude),
    transversalityResidual: Math.max(
      transversalityResidual(input.transverseKx, input.transverseKy, signedKz, electricField),
      transversalityResidual(input.transverseKx, input.transverseKy, signedKz, magneticField)
    )
  };
}

function longitudinalComponent(kx: number, ky: number, kz: Complex, fx: Complex, fy: Complex): Complex {
  return cabs(kz) > 1e-14
    ? cscale(cdiv(cadd(cscale(fx, kx), cscale(fy, ky)), kz), -1)
    : complex(0);
}

function poyntingFluxZ(ex: Complex, ey: Complex, hx: Complex, hy: Complex): number {
  return cscale(csub(cmul(ex, cconj(hy)), cmul(ey, cconj(hx))), 0.5).re;
}

function transversalityResidual(kx: number, ky: number, kz: Complex, field: PhysicsComplexVec3): number {
  return cabs(cadd(cadd(cscale(field[0], kx), cscale(field[1], ky)), cmul(kz, field[2])));
}

function normalizedKzForMaterial(material: MaxwellMaterialSample, normalizedKx: number, normalizedKy: number): Complex {
  const index = complexIndex(material);
  const propagationIndex = complex(index.re, Math.abs(index.im));
  let value = csqrt(csub(cmul(propagationIndex, propagationIndex), complex(normalizedKx * normalizedKx + normalizedKy * normalizedKy)));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) value = cscale(value, -1);
  return value;
}

function homogeneousMaterial(spec: VectorRcwa2dAdmittanceBasisDiagnosticSpec): MaxwellMaterialSample | null {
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

function multiplyMatrixVector(matrix: ComplexMatrix, vector: readonly Complex[]): Complex[] {
  const column = vector.map((value) => [value]);
  return multiplyComplexMatrices(matrix, column).map((row) => row[0]!);
}

function materialWarnings(side: "left" | "right", material: MaxwellMaterialSample | null): string[] {
  return material ? [] : [`${side} exterior is patterned/truncated, so source-driven order kz values are diagnostic placeholders.`];
}

type SourceDrivenPlanarJonesMaterials = {
  left: MaxwellMaterialSample;
  right: MaxwellMaterialSample;
  layers: Array<{
    id: string;
    label: string;
    material: MaxwellMaterialSample;
    thicknessM: number;
  }>;
};

function sourceDrivenPlanarJonesMaterials(spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec): SourceDrivenPlanarJonesMaterials | null {
  if ((spec.incidentHarmonicM ?? 0) !== 0 || (spec.incidentHarmonicN ?? 0) !== 0) return null;
  const leftMaterial = homogeneousMaterial(spec.leftExterior);
  const rightMaterial = homogeneousMaterial(spec.rightExterior);
  const layers = spec.layers.map((layer) => {
    const material = homogeneousMaterial(layer);
    return material ? {
      id: layer.id,
      label: layer.label,
      material,
      thicknessM: layer.thicknessM
    } : null;
  });
  if (!leftMaterial || !rightMaterial || layers.some((layer) => layer === null)) return null;
  return {
    left: leftMaterial,
    right: rightMaterial,
    layers: layers as SourceDrivenPlanarJonesMaterials["layers"]
  };
}

function sourceDrivenPlanarJonesReference(
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec,
  materials: SourceDrivenPlanarJonesMaterials
): VectorRcwa2dJonesPlanarResult {
  return runVectorRcwa2dJonesPlanar({
    id: `${spec.id}-planar-jones-reference`,
    label: `${spec.label} planar Jones reference`,
    wavelengthM: spec.leftExterior.wavelengthM,
    periodXM: spec.leftExterior.periodXM,
    periodYM: spec.leftExterior.periodYM,
    thetaRad: spec.leftExterior.thetaRad,
    phiRad: spec.leftExterior.phiRad,
    harmonicCountX: spec.leftExterior.harmonicCountX,
    harmonicCountY: spec.leftExterior.harmonicCountY ?? spec.leftExterior.harmonicCountX,
    superstrate: materials.left,
    substrate: materials.right,
    layers: materials.layers,
    incidentJones: spec.incidentJones,
    tolerance: spec.sourceDrivenOrderFieldTolerance ?? spec.tolerance
  });
}

function planarJonesResidualsFor(input: {
  reference: VectorRcwa2dJonesPlanarResult;
  totals: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic["totals"];
  reflectedOrders: readonly VectorRcwa2dOrderField[];
  transmittedOrders: readonly VectorRcwa2dOrderField[];
  leftMaterial: MaxwellMaterialSample;
  rightMaterial: MaxwellMaterialSample;
  fieldComparable: boolean;
}): Pick<VectorRcwa2dSourceDrivenOrderFieldsDiagnostic["residuals"], "planarJonesPowerResidual" | "planarJonesFieldResidual"> {
  return {
    planarJonesPowerResidual: Math.max(
      Math.abs(input.totals.reflectedPower - input.reference.totalReflectance),
      Math.abs(input.totals.transmittedPower - input.reference.totalTransmittance),
      Math.abs(Math.max(0, input.totals.rawAbsorbance) - input.reference.totalAbsorbance)
    ),
    planarJonesFieldResidual: input.fieldComparable
      ? planarJonesFieldResidualFor(input.reference, input.reflectedOrders, input.transmittedOrders, input.leftMaterial, input.rightMaterial)
      : null
  };
}

function planarJonesFieldResidualFor(
  reference: VectorRcwa2dJonesPlanarResult,
  reflectedOrders: readonly VectorRcwa2dOrderField[],
  transmittedOrders: readonly VectorRcwa2dOrderField[],
  leftMaterial: MaxwellMaterialSample,
  rightMaterial: MaxwellMaterialSample
): number {
  let residual = 0;
  for (const [index, referenceOrder] of reference.orders.entries()) {
    const reflected = reflectedOrders[index] ?? reflectedOrders.find((order) => order.m === referenceOrder.m && order.n === referenceOrder.n);
    const transmitted = transmittedOrders[index] ?? transmittedOrders.find((order) => order.m === referenceOrder.m && order.n === referenceOrder.n);
    if (!reflected || !transmitted) return Number.POSITIVE_INFINITY;
    const expectedReflected = phaseAlignedJonesOrderFields({
      incidentJones: reference.incidentJones,
      scatteringJones: referenceOrder.reflectionJones,
      normalizedKx: referenceOrder.normalizedKx,
      normalizedKy: referenceOrder.normalizedKy,
      direction: "reflection",
      material: leftMaterial
    });
    const expectedTransmitted = phaseAlignedJonesOrderFields({
      incidentJones: reference.incidentJones,
      scatteringJones: referenceOrder.transmissionJones,
      normalizedKx: referenceOrder.normalizedKx,
      normalizedKy: referenceOrder.normalizedKy,
      direction: "transmission",
      material: rightMaterial
    });
    residual = Math.max(
      residual,
      complexVec3Residual(reflected.electricField, expectedReflected.electricField),
      complexVec3Residual(reflected.magneticField, expectedReflected.magneticField),
      complexVec3Residual(transmitted.electricField, expectedTransmitted.electricField),
      complexVec3Residual(transmitted.magneticField, expectedTransmitted.magneticField)
    );
  }
  return residual;
}

function phaseAlignedJonesOrderFields(input: {
  incidentJones: JonesVector2;
  scatteringJones: RcwaJonesMatrix2;
  normalizedKx: number;
  normalizedKy: number;
  direction: "reflection" | "transmission";
  material: MaxwellMaterialSample;
}): { electricField: PhysicsComplexVec3; magneticField: PhysicsComplexVec3 } {
  const kzMagnitude = normalizedKzForMaterial(input.material, input.normalizedKx, input.normalizedKy);
  const signedKz = cscale(kzMagnitude, input.direction === "reflection" ? -1 : 1);
  const outgoingJones = {
    s: cadd(cmul(input.incidentJones.s, cconj(input.scatteringJones[0][0])), cmul(input.incidentJones.p, cconj(input.scatteringJones[0][1]))),
    p: cadd(cmul(input.incidentJones.s, cconj(input.scatteringJones[1][0])), cmul(input.incidentJones.p, cconj(input.scatteringJones[1][1])))
  };
  const index = propagationIndex(input.material);
  const sElectric = sElectricField(input.normalizedKx, input.normalizedKy);
  const pElectric = pElectricField(input.normalizedKx, input.normalizedKy, signedKz, index);
  const electricField = combineJonesFields(outgoingJones, sElectric, pElectric);
  const normalizedK: PhysicsComplexVec3 = [complex(input.normalizedKx), complex(input.normalizedKy), signedKz];
  return {
    electricField,
    magneticField: crossComplexVec3(normalizedK, electricField)
  };
}

function sElectricField(normalizedKx: number, normalizedKy: number): PhysicsComplexVec3 {
  const transverse = Math.hypot(normalizedKx, normalizedKy);
  if (transverse <= 1e-14) return [complex(0), complex(1), complex(0)];
  return [
    complex(-normalizedKy / transverse),
    complex(normalizedKx / transverse),
    complex(0)
  ];
}

function pElectricField(normalizedKx: number, normalizedKy: number, normalizedKz: Complex, index: Complex): PhysicsComplexVec3 {
  const transverse = Math.hypot(normalizedKx, normalizedKy);
  if (transverse <= 1e-14) return [cdiv(normalizedKz, index), complex(0), complex(0)];
  return [
    cdiv(cscale(normalizedKz, normalizedKx / transverse), index),
    cdiv(cscale(normalizedKz, normalizedKy / transverse), index),
    cdiv(complex(-transverse), index)
  ];
}

function combineJonesFields(jones: JonesVector2, sField: PhysicsComplexVec3, pField: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [
    cadd(cmul(jones.s, sField[0]), cmul(jones.p, pField[0])),
    cadd(cmul(jones.s, sField[1]), cmul(jones.p, pField[1])),
    cadd(cmul(jones.s, sField[2]), cmul(jones.p, pField[2]))
  ];
}

function crossComplexVec3(a: PhysicsComplexVec3, b: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [
    csub(cmul(a[1], b[2]), cmul(a[2], b[1])),
    csub(cmul(a[2], b[0]), cmul(a[0], b[2])),
    csub(cmul(a[0], b[1]), cmul(a[1], b[0]))
  ];
}

function propagationIndex(material: MaxwellMaterialSample): Complex {
  const index = complexIndex(material);
  return complex(index.re, Math.abs(index.im));
}

function losslessPlanarJonesFieldsComparable(
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec,
  materials: SourceDrivenPlanarJonesMaterials,
  tolerance: number
): boolean {
  return [materials.left, materials.right, ...materials.layers.map((layer) => layer.material)]
    .every((material) => Math.abs(material.refractiveIndex.k) <= tolerance)
    && sameMaterial(materials.left, spec.leftExterior.superstrate);
}

function complexVec3Residual(a: PhysicsComplexVec3, b: PhysicsComplexVec3): number {
  return Math.max(cabs(csub(a[0], b[0])), cabs(csub(a[1], b[1])), cabs(csub(a[2], b[2])));
}

function complexVectorResidual(left: readonly Complex[], right: readonly Complex[]): number {
  if (left.length !== right.length) return Number.POSITIVE_INFINITY;
  return left.reduce((max, value, index) => Math.max(max, cabs(csub(value, right[index]!))), 0);
}

function residualWarnings(residuals: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.sourceProjectionResidual > tolerance) warnings.push(`source-driven projection residual ${residuals.sourceProjectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.powerPortAmplitudeResidual > tolerance) warnings.push(`source-driven power-port amplitude residual ${residuals.powerPortAmplitudeResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.stackModeSortingPermutationResidual !== null && residuals.stackModeSortingPermutationResidual > 0) warnings.push("source-driven stack mode sorting did not produce a complete permutation.");
  if (residuals.stackModeSortingEigenResidual !== null && residuals.stackModeSortingEigenResidual > tolerance) warnings.push(`source-driven stack mode-sorting eigen residual ${residuals.stackModeSortingEigenResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.stackModeSortingHomogeneousTwoModesResidual !== null && residuals.stackModeSortingHomogeneousTwoModesResidual > 0) warnings.push("source-driven homogeneous stack mode sorting did not find exactly two vector modes per harmonic.");
  if (residuals.stackModeSortingHomogeneousSpectrumMatchingResidual !== null && residuals.stackModeSortingHomogeneousSpectrumMatchingResidual > tolerance) warnings.push(`source-driven homogeneous stack mode-sorting spectrum residual ${residuals.stackModeSortingHomogeneousSpectrumMatchingResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxOrderTransversalityResidual > tolerance) warnings.push(`source-driven order transversality residual ${residuals.maxOrderTransversalityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackReflectedPowerResidual !== null && residuals.selfStackReflectedPowerResidual > tolerance) warnings.push(`source-driven self-stack reflected power ${residuals.selfStackReflectedPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackTransmittedPowerResidual !== null && residuals.selfStackTransmittedPowerResidual > tolerance) warnings.push(`source-driven self-stack transmitted power residual ${residuals.selfStackTransmittedPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackEnergyResidual !== null && residuals.selfStackEnergyResidual > tolerance) warnings.push(`source-driven self-stack energy residual ${residuals.selfStackEnergyResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.planarJonesPowerResidual !== null && residuals.planarJonesPowerResidual > tolerance) warnings.push(`source-driven planar Jones power residual ${residuals.planarJonesPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.planarJonesFieldResidual !== null && residuals.planarJonesFieldResidual > tolerance) warnings.push(`source-driven planar Jones complex E/H field residual ${residuals.planarJonesFieldResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dStackSMatrixDiagnostic["stackKind"]): string[] {
  if (kind !== "patterned-or-truncated-stack") return [];
  return ["Patterned source-driven 2D order fields remain diagnostic-only until Li-factorized mode tracking and external 2D benchmarks validate source-to-order mappings."];
}

function roundJones(jones: JonesVector2): JonesVector2 {
  return {
    s: cround(jones.s),
    p: cround(jones.p)
  };
}

function roundOrder(order: VectorRcwa2dOrderField): VectorRcwa2dOrderField {
  return {
    ...order,
    normalizedK: roundComplexVec3(order.normalizedK),
    electricField: roundComplexVec3(order.electricField),
    magneticField: roundComplexVec3(order.magneticField),
    powerFlux: round(order.powerFlux),
    powerFraction: round(order.powerFraction),
    transversalityResidual: round(order.transversalityResidual)
  };
}

function roundComplexVec3(value: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cround(value[0]), cround(value[1]), cround(value[2])];
}

function roundTotals(totals: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic["totals"]): VectorRcwa2dSourceDrivenOrderFieldsDiagnostic["totals"] {
  return {
    reflectedPower: round(totals.reflectedPower),
    transmittedPower: round(totals.transmittedPower),
    rawAbsorbance: round(totals.rawAbsorbance),
    energyBalanceResidual: round(totals.energyBalanceResidual)
  };
}

function roundResiduals(residuals: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic["residuals"]): VectorRcwa2dSourceDrivenOrderFieldsDiagnostic["residuals"] {
  return {
    sourceProjectionResidual: round(residuals.sourceProjectionResidual),
    powerPortAmplitudeResidual: round(residuals.powerPortAmplitudeResidual),
    stackModeSortingPermutationResidual: residuals.stackModeSortingPermutationResidual === null ? null : round(residuals.stackModeSortingPermutationResidual),
    stackModeSortingEigenResidual: residuals.stackModeSortingEigenResidual === null ? null : round(residuals.stackModeSortingEigenResidual),
    stackModeSortingHomogeneousTwoModesResidual: residuals.stackModeSortingHomogeneousTwoModesResidual === null ? null : round(residuals.stackModeSortingHomogeneousTwoModesResidual),
    stackModeSortingHomogeneousSpectrumMatchingResidual: residuals.stackModeSortingHomogeneousSpectrumMatchingResidual === null ? null : round(residuals.stackModeSortingHomogeneousSpectrumMatchingResidual),
    maxOrderTransversalityResidual: round(residuals.maxOrderTransversalityResidual),
    selfStackReflectedPowerResidual: residuals.selfStackReflectedPowerResidual === null ? null : round(residuals.selfStackReflectedPowerResidual),
    selfStackTransmittedPowerResidual: residuals.selfStackTransmittedPowerResidual === null ? null : round(residuals.selfStackTransmittedPowerResidual),
    selfStackEnergyResidual: residuals.selfStackEnergyResidual === null ? null : round(residuals.selfStackEnergyResidual),
    planarJonesPowerResidual: residuals.planarJonesPowerResidual === null ? null : round(residuals.planarJonesPowerResidual),
    planarJonesFieldResidual: residuals.planarJonesFieldResidual === null ? null : round(residuals.planarJonesFieldResidual),
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
