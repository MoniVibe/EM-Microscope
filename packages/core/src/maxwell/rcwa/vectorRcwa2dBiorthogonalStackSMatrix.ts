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
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnostic,
  type VectorRcwa2dAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dAdmittanceBasis";
import {
  diagnoseVectorRcwa2dBiorthogonalInterfaceMatchingFromBases,
  type VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic
} from "./vectorRcwa2dBiorthogonalInterfaceMatching";
import { diagnoseVectorRcwa2dModeBasis, type VectorRcwa2dModeBasisDiagnostic } from "./vectorRcwa2dModeBasis";
import {
  diagnoseVectorRcwa2dStackSMatrix,
  type VectorRcwa2dStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dStackSMatrix";
import type { VectorRcwa2dInterfaceScatteringBlocks } from "./vectorRcwa2dInterfaceMatching";

export type VectorRcwa2dBiorthogonalStackSMatrixDiagnosticSpec = Omit<VectorRcwa2dStackSMatrixDiagnosticSpec, "tolerance"> & {
  biorthogonalStackTolerance?: number;
};

export type VectorRcwa2dBiorthogonalStackSMatrixDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalStackSMatrixDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-biorthogonal-stack-smatrix-diagnostic.v0";
  method: "dual-projected-interface-redheffer-stack";
  stackKind: "homogeneous-self-stack" | "homogeneous-stack" | "patterned-or-truncated-stack";
  layerCount: number;
  vectorBlockSize: number;
  biorthogonalStackTolerance: number;
  interfaceHashes: string[];
  layerModeBasisHashes: string[];
  directStackSMatrixHash: string;
  scattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    maxProjectedInterfaceResidual: number;
    maxInterfaceDirectAgreementResidual: number;
    maxDirectReferenceInterfaceConditionNumber: number;
    maxProjectedInterfaceConditionNumber: number;
    maxRedhefferDenominatorConditionNumber: number;
    directStackScatteringResidual: number;
    modalBasisMismatchResidual: number;
    cascadeAssociativityResidual: number;
    propagationPassivityExcess: number;
    selfStackReflectionResidual: number | null;
    selfStackTransmissionResidual: number | null;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-231-biorthogonal-stack-validation" | "RCWA-237-li-factorized-mode-tracking" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dBiorthogonalStackSMatrixLimitations = [
  "This builds a 2D vector multilayer stack S-matrix from dual-projected interface solves and layer propagation using Redheffer products.",
  "It validates homogeneous self-stacks as propagation-only, compares the dual-basis cascade against the direct stack S-matrix diagnostic, and reports Redheffer denominator conditioning.",
  "Patterned stack use remains diagnostic-only until Li-factorized mode tracking, patterned order fields, and external stack/order benchmarks validate the solve."
] as const;

export function diagnoseVectorRcwa2dBiorthogonalStackSMatrix(
  spec: VectorRcwa2dBiorthogonalStackSMatrixDiagnosticSpec
): VectorRcwa2dBiorthogonalStackSMatrixDiagnostic {
  validateSpec(spec);
  const media = [spec.leftExterior, ...spec.layers, spec.rightExterior];
  const bases = media.map((medium) => diagnoseVectorRcwa2dAdmittanceBasis(medium));
  validateCompatibleSizes(bases);
  const size = bases[0]!.vectorBlockSize;
  const layerModeBases = spec.layers.map((layer) => diagnoseVectorRcwa2dModeBasis(layer));
  const biorthogonalStackTolerance = spec.biorthogonalStackTolerance ?? Math.max(...bases.map((basis) => basis.admittanceTolerance));
  const directStack = diagnoseVectorRcwa2dStackSMatrix({
    id: `${spec.id}-direct-stack-reference`,
    label: `${spec.label} direct stack reference`,
    leftExterior: spec.leftExterior,
    layers: spec.layers,
    rightExterior: spec.rightExterior,
    tolerance: biorthogonalStackTolerance,
    includeModeSortingEvidence: false
  });
  const interfaces: VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic[] = [];
  const stages: RcwaScatteringMatrix[] = [];
  for (let index = 0; index < media.length - 1; index += 1) {
    const diagnostic = diagnoseVectorRcwa2dBiorthogonalInterfaceMatchingFromBases({
      id: `${spec.id}-interface-${index}`,
      label: `${spec.label} interface ${index}`,
      left: bases[index]!,
      right: bases[index + 1]!,
      biorthogonalInterfaceTolerance: biorthogonalStackTolerance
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
  const selfStack = modalBasisMismatchResidual <= biorthogonalStackTolerance && bases.every((basis) => basis.assemblyKind === "homogeneous");
  const expectedTransmission = expectedSelfStackTransmission(size, layerModeBases);
  const stackKind = bases.every((basis) => basis.assemblyKind === "homogeneous")
    ? selfStack ? "homogeneous-self-stack" as const : "homogeneous-stack" as const
    : "patterned-or-truncated-stack" as const;
  const residuals = {
    maxProjectedInterfaceResidual: Math.max(...interfaces.map((diagnostic) => Math.max(
      diagnostic.residuals.leftProjectedEquationResidual,
      diagnostic.residuals.rightProjectedEquationResidual
    ))),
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
    directStackScatteringResidual: scatteringResidual(scattering, directStack.scattering),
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
    ...prefixedWarnings("direct-stack-reference", directStack.warnings),
    ...residualWarnings(residuals, biorthogonalStackTolerance),
    ...patternedWarnings(stackKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalStackSMatrixDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-biorthogonal-stack-smatrix-diagnostic.v0" as const,
    method: "dual-projected-interface-redheffer-stack" as const,
    stackKind,
    layerCount: spec.layers.length,
    vectorBlockSize: size,
    biorthogonalStackTolerance,
    interfaceHashes: interfaces.map((diagnostic) => diagnostic.resultHash),
    layerModeBasisHashes: layerModeBases.map((basis) => basis.resultHash),
    directStackSMatrixHash: directStack.resultHash,
    scattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-231-biorthogonal-stack-validation" as const,
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dBiorthogonalStackSMatrixLimitations]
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

function validateSpec(spec: VectorRcwa2dBiorthogonalStackSMatrixDiagnosticSpec): void {
  if (spec.layers.length < 1) throw new Error("2D vector biorthogonal stack S-matrix diagnostic requires at least one layer");
}

function validateCompatibleSizes(bases: readonly VectorRcwa2dAdmittanceBasisDiagnostic[]): void {
  const expected = bases[0]?.vectorBlockSize;
  if (!expected) throw new Error("2D vector biorthogonal stack S-matrix diagnostic requires at least two media");
  const mismatch = bases.find((basis) => basis.vectorBlockSize !== expected);
  if (mismatch) throw new Error(`2D vector biorthogonal stack S-matrix requires matching modal sizes, got ${bases.map((basis) => basis.vectorBlockSize).join(", ")}`);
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

function expectedSelfStackTransmission(size: number, layerModeBases: readonly VectorRcwa2dModeBasisDiagnostic[]): ComplexMatrix {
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

function basisMismatchResidual(bases: readonly VectorRcwa2dAdmittanceBasisDiagnostic[]): number {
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

function residualWarnings(residuals: VectorRcwa2dBiorthogonalStackSMatrixDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.maxProjectedInterfaceResidual > tolerance) warnings.push(`biorthogonal stack interface residual ${residuals.maxProjectedInterfaceResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxInterfaceDirectAgreementResidual > tolerance) warnings.push(`biorthogonal/direct stack interface residual ${residuals.maxInterfaceDirectAgreementResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxDirectReferenceInterfaceConditionNumber) || residuals.maxDirectReferenceInterfaceConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max biorthogonal stack direct-reference interface condition estimate ${residuals.maxDirectReferenceInterfaceConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxProjectedInterfaceConditionNumber) || residuals.maxProjectedInterfaceConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max biorthogonal stack projected interface condition estimate ${residuals.maxProjectedInterfaceConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxRedhefferDenominatorConditionNumber) || residuals.maxRedhefferDenominatorConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max biorthogonal stack Redheffer denominator condition estimate ${residuals.maxRedhefferDenominatorConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (residuals.directStackScatteringResidual > tolerance) warnings.push(`biorthogonal/direct stack S-matrix residual ${residuals.directStackScatteringResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.cascadeAssociativityResidual > tolerance) warnings.push(`biorthogonal stack Redheffer associativity residual ${residuals.cascadeAssociativityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.propagationPassivityExcess > tolerance) warnings.push(`biorthogonal stack propagation passivity excess ${residuals.propagationPassivityExcess.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackReflectionResidual !== null && residuals.selfStackReflectionResidual > tolerance) warnings.push(`biorthogonal self-stack reflection residual ${residuals.selfStackReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackTransmissionResidual !== null && residuals.selfStackTransmissionResidual > tolerance) warnings.push(`biorthogonal self-stack transmission residual ${residuals.selfStackTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dBiorthogonalStackSMatrixDiagnostic["stackKind"]): string[] {
  if (kind !== "patterned-or-truncated-stack") return [];
  return ["Patterned biorthogonal stack S-matrices remain diagnostic-only until Li-factorized mode tracking, patterned order fields, and external stack/order benchmarks validate the solve."];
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
  residuals: VectorRcwa2dBiorthogonalStackSMatrixDiagnostic["residuals"]
): VectorRcwa2dBiorthogonalStackSMatrixDiagnostic["residuals"] {
  return {
    maxProjectedInterfaceResidual: round(residuals.maxProjectedInterfaceResidual),
    maxInterfaceDirectAgreementResidual: round(residuals.maxInterfaceDirectAgreementResidual),
    maxDirectReferenceInterfaceConditionNumber: round(residuals.maxDirectReferenceInterfaceConditionNumber),
    maxProjectedInterfaceConditionNumber: round(residuals.maxProjectedInterfaceConditionNumber),
    maxRedhefferDenominatorConditionNumber: round(residuals.maxRedhefferDenominatorConditionNumber),
    directStackScatteringResidual: round(residuals.directStackScatteringResidual),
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
