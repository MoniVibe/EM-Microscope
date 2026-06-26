import type { PhysicsComplexVec3 } from "../../physics/fields";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cabs2, cadd, cconj, cdiv, cmul, complex, cround, cscale, csqrt, csub, type Complex } from "../complex";
import { complexIndex, type MaxwellMaterialSample } from "../materials";
import {
  createRectangularHarmonicLattice2D,
  isPropagatingKz2D,
  normalizedTransverseWavevectors2D,
  type RcwaHarmonic2D,
  type RcwaHarmonicLattice2D
} from "./harmonics2d";
import type { ComplexMatrix } from "./rcwaMath";
import {
  diagnoseVectorRcwa2dLiAdmittanceBasis,
  type VectorRcwa2dLiAdmittanceBasisDiagnostic,
  type VectorRcwa2dLiAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dLiAdmittanceBasis";
import type { JonesVector2 } from "./vectorRcwa2dJonesPlanar";

export type VectorRcwa2dLiSourceProjectionDiagnosticSpec = VectorRcwa2dLiAdmittanceBasisDiagnosticSpec & {
  incidentHarmonicM?: number;
  incidentHarmonicN?: number;
  incidentJones: JonesVector2;
  sourceProjectionTolerance?: number;
};

export type VectorRcwa2dLiSourceProjectionDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiSourceProjectionDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-source-projection-diagnostic.v0";
  method: "physical-jones-plane-wave-to-li-modal-basis-projection";
  liAdmittanceBasisHash: string;
  assemblyKind: VectorRcwa2dLiAdmittanceBasisDiagnostic["assemblyKind"];
  homogeneousMaterialId: string | null;
  sourceMaterialId: string;
  vectorBlockSize: number;
  scalarHarmonicCount: number;
  lattice: RcwaHarmonicLattice2D;
  incidentHarmonic: RcwaHarmonic2D;
  incidentJones: JonesVector2;
  incidentJonesPower: number;
  targetNormalizedK: PhysicsComplexVec3;
  targetElectricField: PhysicsComplexVec3;
  targetMagneticField: PhysicsComplexVec3;
  targetMagneticBoundaryField: PhysicsComplexVec3;
  targetTransverseElectric: Complex[];
  targetTransverseMagnetic: Complex[];
  modalAmplitudes: Complex[];
  reconstructedTransverseElectric: Complex[];
  reconstructedTransverseMagnetic: Complex[];
  incidentPowerFlux: number;
  incidentPropagating: boolean;
  residuals: {
    electricProjectionResidual: number;
    magneticProjectionResidual: number;
    combinedBoundaryProjectionResidual: number;
    transversalityResidual: number;
    incidentPowerFluxPositiveResidual: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<
    "RCWA-238-physical-source-projection"
    | "RCWA-240-patterned-order-fields"
    | "RCWA-245-order-field-validation"
    | "RCWA-250-external-2d-benchmarks"
    | "RCWA-290-li-source-to-order-validation"
  >;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiSourceProjectionLimitations = [
  "This maps a physical coherent Jones plane-wave source into the Li-factorized 2D vector RCWA transverse modal basis.",
  "The homogeneous path validates that the Li modal amplitudes reconstruct both transverse E and H and preserve k dot E transversality.",
  "Patterned Li source projection remains diagnostic-only until Li-factorized source-to-order fields and external 2D benchmarks validate patterned modal excitation."
] as const;

export function diagnoseVectorRcwa2dLiSourceProjection(spec: VectorRcwa2dLiSourceProjectionDiagnosticSpec): VectorRcwa2dLiSourceProjectionDiagnostic {
  validateSpec(spec);
  const admittance = diagnoseVectorRcwa2dLiAdmittanceBasis(spec);
  const tolerance = spec.sourceProjectionTolerance
    ?? spec.admittanceTolerance
    ?? spec.eigensolverTolerance
    ?? spec.liOperatorTolerance
    ?? spec.liFactorizationTolerance
    ?? spec.tolerance
    ?? 1e-9;
  const lattice = createRectangularHarmonicLattice2D({
    countX: spec.harmonicCountX,
    countY: spec.harmonicCountY ?? spec.harmonicCountX
  });
  const incidentHarmonic = findIncidentHarmonic(lattice, spec.incidentHarmonicM ?? 0, spec.incidentHarmonicN ?? 0);
  const transverse = normalizedTransverseWavevectors2D({
    lattice,
    wavelengthM: spec.wavelengthM,
    periodXM: spec.periodXM,
    periodYM: spec.periodYM,
    incidentIndex: spec.superstrate.refractiveIndex.n,
    thetaRad: spec.thetaRad,
    phiRad: spec.phiRad
  });
  const homogeneous = homogeneousMaterial(spec);
  const sourceMaterial = homogeneous ?? spec.superstrate;
  const wavevector = transverse[incidentHarmonic.index]!;
  const target = physicalJonesField({
    normalizedKx: wavevector.normalizedKx,
    normalizedKy: wavevector.normalizedKy,
    material: sourceMaterial,
    jones: spec.incidentJones
  });
  const targetMagneticBoundaryField = magneticBoundaryField(target.magneticField);
  const targetTransverseElectric = transverseVector(admittance.vectorBlockSize, incidentHarmonic.index, target.electricField);
  const targetTransverseMagnetic = transverseVector(admittance.vectorBlockSize, incidentHarmonic.index, targetMagneticBoundaryField);
  const modalAmplitudes = multiplyMatrixVector(admittance.matrices.inverseElectricBoundaryBasis, targetTransverseElectric);
  const reconstructedTransverseElectric = multiplyMatrixVector(admittance.matrices.electricBoundaryBasis, modalAmplitudes);
  const reconstructedTransverseMagnetic = multiplyMatrixVector(admittance.matrices.magneticBoundaryBasis, modalAmplitudes);
  const electricProjectionResidual = vectorDifferenceResidual(reconstructedTransverseElectric, targetTransverseElectric);
  const magneticProjectionResidual = vectorDifferenceResidual(reconstructedTransverseMagnetic, targetTransverseMagnetic);
  const incidentPowerFlux = poyntingFluxZ(target.electricField, target.magneticField);
  const residuals = {
    electricProjectionResidual,
    magneticProjectionResidual,
    combinedBoundaryProjectionResidual: Math.max(electricProjectionResidual, magneticProjectionResidual),
    transversalityResidual: transversalityResidual(target.normalizedK, target.electricField),
    incidentPowerFluxPositiveResidual: incidentPowerFlux > tolerance ? 0 : 1,
    patternedProductionBlocker: admittance.assemblyKind === "patterned-or-truncated" ? 1 : 0
  };
  const warnings = [
    ...admittance.warnings,
    ...residualWarnings(residuals, tolerance),
    ...patternedWarnings(admittance.assemblyKind, sourceMaterial.id)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiSourceProjectionDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-source-projection-diagnostic.v0" as const,
    method: "physical-jones-plane-wave-to-li-modal-basis-projection" as const,
    liAdmittanceBasisHash: admittance.resultHash,
    assemblyKind: admittance.assemblyKind,
    homogeneousMaterialId: homogeneous?.id ?? null,
    sourceMaterialId: sourceMaterial.id,
    vectorBlockSize: admittance.vectorBlockSize,
    scalarHarmonicCount: lattice.count,
    lattice,
    incidentHarmonic,
    incidentJones: spec.incidentJones,
    incidentJonesPower: cabs2(spec.incidentJones.s) + cabs2(spec.incidentJones.p),
    targetNormalizedK: target.normalizedK,
    targetElectricField: target.electricField,
    targetMagneticField: target.magneticField,
    targetMagneticBoundaryField,
    targetTransverseElectric,
    targetTransverseMagnetic,
    modalAmplitudes,
    reconstructedTransverseElectric,
    reconstructedTransverseMagnetic,
    incidentPowerFlux,
    incidentPropagating: isPropagatingKz2D(target.normalizedK[2]),
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-238-physical-source-projection" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-245-order-field-validation" as const,
      "RCWA-250-external-2d-benchmarks" as const,
      "RCWA-290-li-source-to-order-validation" as const
    ],
    limitations: [...vectorRcwa2dLiSourceProjectionLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      incidentJones: roundJones(draft.incidentJones),
      incidentJonesPower: round(draft.incidentJonesPower),
      targetNormalizedK: roundComplexVec3(draft.targetNormalizedK),
      targetElectricField: roundComplexVec3(draft.targetElectricField),
      targetMagneticField: roundComplexVec3(draft.targetMagneticField),
      targetMagneticBoundaryField: roundComplexVec3(draft.targetMagneticBoundaryField),
      targetTransverseElectric: roundComplexVector(draft.targetTransverseElectric),
      targetTransverseMagnetic: roundComplexVector(draft.targetTransverseMagnetic),
      modalAmplitudes: roundComplexVector(draft.modalAmplitudes),
      reconstructedTransverseElectric: roundComplexVector(draft.reconstructedTransverseElectric),
      reconstructedTransverseMagnetic: roundComplexVector(draft.reconstructedTransverseMagnetic),
      incidentPowerFlux: round(draft.incidentPowerFlux),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function validateSpec(spec: VectorRcwa2dLiSourceProjectionDiagnosticSpec): void {
  if (!Number.isFinite(spec.incidentJones.s.re) || !Number.isFinite(spec.incidentJones.s.im)) throw new Error("2D Li source projection incidentJones.s must be finite");
  if (!Number.isFinite(spec.incidentJones.p.re) || !Number.isFinite(spec.incidentJones.p.im)) throw new Error("2D Li source projection incidentJones.p must be finite");
  if (cabs2(spec.incidentJones.s) + cabs2(spec.incidentJones.p) <= 0) throw new Error("2D Li source projection incidentJones must have nonzero power");
}

function findIncidentHarmonic(lattice: RcwaHarmonicLattice2D, m: number, n: number): RcwaHarmonic2D {
  const harmonic = lattice.harmonics.find((candidate) => candidate.mx === m && candidate.my === n);
  if (!harmonic) throw new Error(`2D Li source projection incident harmonic (${m}, ${n}) is outside the ${lattice.countX}x${lattice.countY} lattice`);
  return harmonic;
}

function physicalJonesField(input: {
  normalizedKx: number;
  normalizedKy: number;
  material: MaxwellMaterialSample;
  jones: JonesVector2;
}): {
  normalizedK: PhysicsComplexVec3;
  electricField: PhysicsComplexVec3;
  magneticField: PhysicsComplexVec3;
} {
  const index = propagationIndex(input.material);
  const normalizedKz = outgoingNormalizedKz(index, input.normalizedKx, input.normalizedKy);
  const sElectric = sElectricField(input.normalizedKx, input.normalizedKy);
  const pElectric = pElectricField(input.normalizedKx, input.normalizedKy, normalizedKz, index);
  const electricField = combineJonesFields(input.jones, sElectric, pElectric);
  const normalizedK: PhysicsComplexVec3 = [complex(input.normalizedKx), complex(input.normalizedKy), normalizedKz];
  return {
    normalizedK,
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

function magneticBoundaryField(physicalMagneticField: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [
    cscale(physicalMagneticField[0], -1),
    cscale(physicalMagneticField[1], -1),
    physicalMagneticField[2]
  ];
}

function transverseVector(vectorBlockSize: number, harmonicIndex: number, field: PhysicsComplexVec3): Complex[] {
  const scalarSize = vectorBlockSize / 2;
  const output = Array.from({ length: vectorBlockSize }, () => complex(0));
  output[harmonicIndex] = field[0];
  output[harmonicIndex + scalarSize] = field[1];
  return output;
}

function multiplyMatrixVector(matrix: ComplexMatrix, vector: readonly Complex[]): Complex[] {
  return matrix.map((row) => row.reduce((sum, value, index) => cadd(sum, cmul(value, vector[index]!)), complex(0)));
}

function vectorDifferenceResidual(a: readonly Complex[], b: readonly Complex[]): number {
  if (a.length !== b.length) throw new Error(`complex vector residual size mismatch ${a.length} versus ${b.length}`);
  let residual = 0;
  for (let index = 0; index < a.length; index += 1) residual = Math.max(residual, cabs(csub(a[index]!, b[index]!)));
  return residual;
}

function poyntingFluxZ(electric: PhysicsComplexVec3, magnetic: PhysicsComplexVec3): number {
  return cscale(csub(cmul(electric[0], cconj(magnetic[1])), cmul(electric[1], cconj(magnetic[0]))), 0.5).re;
}

function transversalityResidual(normalizedK: PhysicsComplexVec3, electric: PhysicsComplexVec3): number {
  return cabs(cadd(cadd(cmul(normalizedK[0], electric[0]), cmul(normalizedK[1], electric[1])), cmul(normalizedK[2], electric[2])));
}

function outgoingNormalizedKz(index: Complex, normalizedKx: number, normalizedKy: number): Complex {
  let value = csqrt(csub(cmul(index, index), complex(normalizedKx * normalizedKx + normalizedKy * normalizedKy)));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) value = cscale(value, -1);
  return value;
}

function propagationIndex(material: MaxwellMaterialSample): Complex {
  const index = complexIndex(material);
  return complex(index.re, Math.abs(index.im));
}

function homogeneousMaterial(spec: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec): MaxwellMaterialSample | null {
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

function residualWarnings(residuals: VectorRcwa2dLiSourceProjectionDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.electricProjectionResidual > tolerance) warnings.push(`Li source electric projection residual ${residuals.electricProjectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.magneticProjectionResidual > tolerance) warnings.push(`Li source magnetic projection residual ${residuals.magneticProjectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.transversalityResidual > tolerance) warnings.push(`Li source k dot E transversality residual ${residuals.transversalityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.incidentPowerFluxPositiveResidual > 0) warnings.push("Li source projection incident field has non-positive z-directed power flux.");
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dLiSourceProjectionDiagnostic["assemblyKind"], sourceMaterialId: string): string[] {
  if (kind === "homogeneous") return [];
  return [`Patterned Li source projection is diagnostic-only; the physical plane-wave target currently uses ${sourceMaterialId} until Li-factorized source-to-order fields and external benchmarks validate patterned modal excitation.`];
}

function roundJones(jones: JonesVector2): JonesVector2 {
  return {
    s: cround(jones.s),
    p: cround(jones.p)
  };
}

function roundComplexVec3(value: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cround(value[0]), cround(value[1]), cround(value[2])];
}

function roundComplexVector(vector: readonly Complex[]): Complex[] {
  return vector.map((value) => cround(value));
}

function roundResiduals(residuals: VectorRcwa2dLiSourceProjectionDiagnostic["residuals"]): VectorRcwa2dLiSourceProjectionDiagnostic["residuals"] {
  return {
    electricProjectionResidual: round(residuals.electricProjectionResidual),
    magneticProjectionResidual: round(residuals.magneticProjectionResidual),
    combinedBoundaryProjectionResidual: round(residuals.combinedBoundaryProjectionResidual),
    transversalityResidual: round(residuals.transversalityResidual),
    incidentPowerFluxPositiveResidual: residuals.incidentPowerFluxPositiveResidual,
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
