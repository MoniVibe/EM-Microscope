import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cround } from "../complex";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  cascadeScatteringMatricesRightAssociatedWithDiagnostics,
  cascadeScatteringMatricesWithDiagnostics,
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices,
  type RcwaScatteringMatrix
} from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dLiAdmittanceBasis,
  type VectorRcwa2dLiAdmittanceBasisDiagnostic,
  type VectorRcwa2dLiAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dLiAdmittanceBasis";
import {
  diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatchingFromBases,
  type VectorRcwa2dLiBiorthogonalInterfaceMatchingDiagnostic
} from "./vectorRcwa2dLiBiorthogonalInterfaceMatching";
import { diagnoseVectorRcwa2dLiModeBasis, type VectorRcwa2dLiModeBasisDiagnostic } from "./vectorRcwa2dLiModeBasis";
import type { VectorRcwa2dInterfaceScatteringBlocks } from "./vectorRcwa2dInterfaceMatching";

export type VectorRcwa2dLiBiorthogonalStackSMatrixDiagnosticSpec = {
  id: string;
  label: string;
  leftExterior: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec;
  layers: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec[];
  rightExterior: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec;
  liBiorthogonalStackTolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalStackSMatrixDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-biorthogonal-stack-smatrix-diagnostic.v0";
  method: "li-dual-projected-interface-redheffer-stack";
  stackKind: "homogeneous-self-stack" | "homogeneous-stack" | "patterned-or-truncated-stack";
  layerCount: number;
  vectorBlockSize: number;
  liBiorthogonalStackTolerance: number;
  interfaceHashes: string[];
  layerLiModeBasisHashes: string[];
  scattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    maxProjectedInterfaceResidual: number;
    maxInterfaceDirectAgreementResidual: number;
    maxDirectReferenceInterfaceConditionNumber: number;
    maxProjectedInterfaceConditionNumber: number;
    maxRedhefferDenominatorConditionNumber: number;
    modalBasisMismatchResidual: number;
    cascadeAssociativityResidual: number;
    propagationPassivityExcess: number;
    selfStackReflectionResidual: number | null;
    selfStackTransmissionResidual: number | null;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks" | "RCWA-280-li-stack-validation" | "RCWA-290-li-source-to-order-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiBiorthogonalStackSMatrixLimitations = [
  "This builds a Li-factorized 2D vector multilayer stack S-matrix from dual-projected Li interface solves and Li layer propagation using Redheffer products.",
  "It validates homogeneous self-stacks as propagation-only, checks Redheffer associativity for the assembled scattering chain, and reports Redheffer denominator conditioning.",
  "Patterned Li stack S-matrices remain diagnostic-only until source-projected order fields and external stack/order benchmarks validate the solve."
] as const;

export function diagnoseVectorRcwa2dLiBiorthogonalStackSMatrix(
  spec: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnosticSpec
): VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic {
  validateSpec(spec);
  const media = [spec.leftExterior, ...spec.layers, spec.rightExterior];
  const bases = media.map((medium) => diagnoseVectorRcwa2dLiAdmittanceBasis(medium));
  validateCompatibleSizes(bases);
  const size = bases[0]!.vectorBlockSize;
  const layerModeBases = spec.layers.map((layer) => diagnoseVectorRcwa2dLiModeBasis(layer));
  const liBiorthogonalStackTolerance = spec.liBiorthogonalStackTolerance ?? Math.max(...bases.map((basis) => basis.admittanceTolerance));
  const interfaces: VectorRcwa2dLiBiorthogonalInterfaceMatchingDiagnostic[] = [];
  const stages: RcwaScatteringMatrix[] = [];
  for (let index = 0; index < media.length - 1; index += 1) {
    const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatchingFromBases({
      id: `${spec.id}-interface-${index}`,
      label: `${spec.label} interface ${index}`,
      left: bases[index]!,
      right: bases[index + 1]!,
      biorthogonalInterfaceTolerance: liBiorthogonalStackTolerance
    });
    interfaces.push(diagnostic);
    stages.push(scatteringMatrixFrom(diagnostic.scattering, size));
    if (index < layerModeBases.length) stages.push(propagationScattering(size, layerModeBases[index]!.matrices.propagationDiagonal));
  }
  const cascade = cascadeScatteringMatricesWithDiagnostics(size, stages);
  const reversedCascade = cascadeScatteringMatricesRightAssociatedWithDiagnostics(size, stages);
  const combined = cascade.scattering;
  const reversed = reversedCascade.scattering;
  const scattering = {
    s11: combined.s11,
    s12: combined.s12,
    s21: combined.s21,
    s22: combined.s22
  };
  const modalBasisMismatchResidual = basisMismatchResidual(bases);
  const allHomogeneous = bases.every((basis) => basis.assemblyKind === "homogeneous");
  const selfStack = modalBasisMismatchResidual <= liBiorthogonalStackTolerance && allHomogeneous;
  const expectedTransmission = expectedSelfStackTransmission(size, layerModeBases);
  const stackKind = allHomogeneous
    ? selfStack ? "homogeneous-self-stack" as const : "homogeneous-stack" as const
    : "patterned-or-truncated-stack" as const;
  const residuals = {
    maxProjectedInterfaceResidual: Math.max(...interfaces.map(projectedInterfaceResidual)),
    maxInterfaceDirectAgreementResidual: Math.max(...interfaces.map((diagnostic) => diagnostic.residuals.referenceScatteringResidual)),
    maxDirectReferenceInterfaceConditionNumber: Math.max(...interfaces.map((diagnostic) => diagnostic.residuals.directReferenceSystemConditionNumber)),
    maxProjectedInterfaceConditionNumber: Math.max(...interfaces.flatMap((diagnostic) => [
      diagnostic.residuals.leftProjectedSystemConditionNumber,
      diagnostic.residuals.rightProjectedSystemConditionNumber
    ])),
    maxRedhefferDenominatorConditionNumber: Math.max(
      cascade.maxRedhefferDenominatorConditionNumber,
      reversedCascade.maxRedhefferDenominatorConditionNumber
    ),
    modalBasisMismatchResidual,
    cascadeAssociativityResidual: scatteringResidual(scatteringFromMatrix(combined), scatteringFromMatrix(reversed)),
    propagationPassivityExcess: Math.max(0, ...layerModeBases.map((basis) => basis.residuals.maxPropagationMagnitude - 1)),
    selfStackReflectionResidual: selfStack
      ? Math.max(maxComplexMatrixAbs(scattering.s11), maxComplexMatrixAbs(scattering.s22))
      : null,
    selfStackTransmissionResidual: selfStack
      ? Math.max(
          maxComplexMatrixAbs(subtractComplexMatrices(scattering.s12, expectedTransmission)),
          maxComplexMatrixAbs(subtractComplexMatrices(scattering.s21, expectedTransmission))
        )
      : null,
    patternedProductionBlocker: stackKind === "patterned-or-truncated-stack" ? 1 : 0
  };
  const warnings = [
    ...bases.flatMap((basis, index) => prefixedWarnings(`medium-${index}`, basis.warnings)),
    ...interfaces.flatMap((diagnostic, index) => prefixedWarnings(`interface-${index}`, diagnostic.warnings)),
    ...residualWarnings(residuals, liBiorthogonalStackTolerance),
    ...patternedWarnings(stackKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalStackSMatrixDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-biorthogonal-stack-smatrix-diagnostic.v0" as const,
    method: "li-dual-projected-interface-redheffer-stack" as const,
    stackKind,
    layerCount: spec.layers.length,
    vectorBlockSize: size,
    liBiorthogonalStackTolerance,
    interfaceHashes: interfaces.map((diagnostic) => diagnostic.resultHash),
    layerLiModeBasisHashes: layerModeBases.map((basis) => basis.resultHash),
    scattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const,
      "RCWA-280-li-stack-validation" as const,
      "RCWA-290-li-source-to-order-validation" as const
    ],
    limitations: [...vectorRcwa2dLiBiorthogonalStackSMatrixLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      scattering: roundScattering(draft.scattering),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function validateSpec(spec: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnosticSpec): void {
  if (spec.layers.length < 1) throw new Error("2D vector Li biorthogonal stack S-matrix diagnostic requires at least one layer");
}

function validateCompatibleSizes(bases: readonly VectorRcwa2dLiAdmittanceBasisDiagnostic[]): void {
  const expected = bases[0]?.vectorBlockSize;
  if (!expected) throw new Error("2D vector Li biorthogonal stack S-matrix diagnostic requires at least two media");
  const mismatch = bases.find((basis) => basis.vectorBlockSize !== expected);
  if (mismatch) throw new Error(`2D vector Li biorthogonal stack S-matrix requires matching modal sizes, got ${bases.map((basis) => basis.vectorBlockSize).join(", ")}`);
}

function projectedInterfaceResidual(diagnostic: VectorRcwa2dLiBiorthogonalInterfaceMatchingDiagnostic): number {
  return Math.max(diagnostic.residuals.leftProjectedEquationResidual, diagnostic.residuals.rightProjectedEquationResidual);
}

function propagationScattering(size: number, propagationDiagonal: ComplexMatrix): RcwaScatteringMatrix {
  return {
    size,
    s11: zeroComplexMatrix(size, size),
    s12: propagationDiagonal,
    s21: propagationDiagonal,
    s22: zeroComplexMatrix(size, size)
  };
}

function scatteringMatrixFrom(blocks: VectorRcwa2dInterfaceScatteringBlocks, size: number): RcwaScatteringMatrix {
  return { size, ...blocks };
}

function scatteringFromMatrix(matrix: RcwaScatteringMatrix): VectorRcwa2dInterfaceScatteringBlocks {
  return {
    s11: matrix.s11,
    s12: matrix.s12,
    s21: matrix.s21,
    s22: matrix.s22
  };
}

function expectedSelfStackTransmission(size: number, layerModeBases: readonly VectorRcwa2dLiModeBasisDiagnostic[]): ComplexMatrix {
  return layerModeBases.reduce(
    (combined, basis) => multiplyComplexMatrices(combined, basis.matrices.propagationDiagonal),
    identityComplexMatrix(size)
  );
}

function identityComplexMatrix(size: number): ComplexMatrix {
  const output = zeroComplexMatrix(size, size);
  for (let index = 0; index < size; index += 1) output[index]![index] = { re: 1, im: 0 };
  return output;
}

function basisMismatchResidual(bases: readonly VectorRcwa2dLiAdmittanceBasisDiagnostic[]): number {
  const reference = bases[0]!;
  return bases.slice(1).reduce((max, basis) => Math.max(
    max,
    maxComplexMatrixAbs(subtractComplexMatrices(reference.matrices.electricBoundaryBasis, basis.matrices.electricBoundaryBasis)),
    maxComplexMatrixAbs(subtractComplexMatrices(reference.matrices.magneticBoundaryBasis, basis.matrices.magneticBoundaryBasis))
  ), 0);
}

function scatteringResidual(left: VectorRcwa2dInterfaceScatteringBlocks, right: VectorRcwa2dInterfaceScatteringBlocks): number {
  return Math.max(
    maxComplexMatrixAbs(subtractComplexMatrices(left.s11, right.s11)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s12, right.s12)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s21, right.s21)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s22, right.s22))
  );
}

function prefixedWarnings(prefix: string, warnings: readonly string[]): string[] {
  return warnings.map((warning) => `${prefix}: ${warning}`);
}

function residualWarnings(residuals: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.maxProjectedInterfaceResidual > tolerance) warnings.push(`Li biorthogonal stack interface residual ${residuals.maxProjectedInterfaceResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxInterfaceDirectAgreementResidual > tolerance) warnings.push(`Li biorthogonal/direct stack interface residual ${residuals.maxInterfaceDirectAgreementResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxDirectReferenceInterfaceConditionNumber) || residuals.maxDirectReferenceInterfaceConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max Li biorthogonal stack direct-reference interface condition estimate ${residuals.maxDirectReferenceInterfaceConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxProjectedInterfaceConditionNumber) || residuals.maxProjectedInterfaceConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max Li biorthogonal stack projected interface condition estimate ${residuals.maxProjectedInterfaceConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxRedhefferDenominatorConditionNumber) || residuals.maxRedhefferDenominatorConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max Li biorthogonal stack Redheffer denominator condition estimate ${residuals.maxRedhefferDenominatorConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (residuals.cascadeAssociativityResidual > tolerance) warnings.push(`Li biorthogonal stack Redheffer associativity residual ${residuals.cascadeAssociativityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.propagationPassivityExcess > tolerance) warnings.push(`Li biorthogonal stack propagation passivity excess ${residuals.propagationPassivityExcess.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackReflectionResidual !== null && residuals.selfStackReflectionResidual > tolerance) warnings.push(`Li biorthogonal self-stack reflection residual ${residuals.selfStackReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackTransmissionResidual !== null && residuals.selfStackTransmissionResidual > tolerance) warnings.push(`Li biorthogonal self-stack transmission residual ${residuals.selfStackTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic["stackKind"]): string[] {
  if (kind !== "patterned-or-truncated-stack") return [];
  return ["Patterned Li biorthogonal stack S-matrices remain diagnostic-only until source-projected patterned order fields and external stack/order benchmarks validate the solve."];
}

function roundScattering(scattering: VectorRcwa2dInterfaceScatteringBlocks): VectorRcwa2dInterfaceScatteringBlocks {
  return {
    s11: roundComplexMatrix(scattering.s11),
    s12: roundComplexMatrix(scattering.s12),
    s21: roundComplexMatrix(scattering.s21),
    s22: roundComplexMatrix(scattering.s22)
  };
}

function roundResiduals(
  residuals: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic["residuals"]
): VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic["residuals"] {
  return {
    maxProjectedInterfaceResidual: round(residuals.maxProjectedInterfaceResidual),
    maxInterfaceDirectAgreementResidual: round(residuals.maxInterfaceDirectAgreementResidual),
    maxDirectReferenceInterfaceConditionNumber: round(residuals.maxDirectReferenceInterfaceConditionNumber),
    maxProjectedInterfaceConditionNumber: round(residuals.maxProjectedInterfaceConditionNumber),
    maxRedhefferDenominatorConditionNumber: round(residuals.maxRedhefferDenominatorConditionNumber),
    modalBasisMismatchResidual: round(residuals.modalBasisMismatchResidual),
    cascadeAssociativityResidual: round(residuals.cascadeAssociativityResidual),
    propagationPassivityExcess: round(residuals.propagationPassivityExcess),
    selfStackReflectionResidual: residuals.selfStackReflectionResidual === null ? null : round(residuals.selfStackReflectionResidual),
    selfStackTransmissionResidual: residuals.selfStackTransmissionResidual === null ? null : round(residuals.selfStackTransmissionResidual),
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  if (!Number.isFinite(value)) return value;
  return Number(value.toFixed(12));
}

function interfaceConditionWarningThreshold(tolerance: number): number {
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}
