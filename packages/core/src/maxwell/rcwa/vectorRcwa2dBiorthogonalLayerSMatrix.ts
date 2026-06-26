import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cround } from "../complex";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  cascadeScatteringMatricesWithDiagnostics,
  maxComplexMatrixAbs,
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
import { diagnoseVectorRcwa2dLayerSMatrix } from "./vectorRcwa2dLayerSMatrix";
import { diagnoseVectorRcwa2dModeBasis } from "./vectorRcwa2dModeBasis";
import type { VectorRcwa2dInterfaceScatteringBlocks } from "./vectorRcwa2dInterfaceMatching";

export type VectorRcwa2dBiorthogonalLayerSMatrixDiagnosticSpec = {
  id: string;
  label: string;
  leftExterior: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  layer: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  rightExterior: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  biorthogonalLayerTolerance?: number;
};

export type VectorRcwa2dBiorthogonalLayerSMatrixDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalLayerSMatrixDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-biorthogonal-layer-smatrix-diagnostic.v0";
  method: "dual-projected-interface-propagation-interface-redheffer";
  assemblyKind: "homogeneous-self-layer" | "homogeneous-layer" | "patterned-or-truncated-layer";
  vectorBlockSize: number;
  biorthogonalLayerTolerance: number;
  leftInterfaceHash: string;
  rightInterfaceHash: string;
  directLayerSMatrixHash: string;
  layerModeBasisHash: string;
  scattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    leftProjectedInterfaceResidual: number;
    rightProjectedInterfaceResidual: number;
    leftInterfaceDirectAgreementResidual: number;
    rightInterfaceDirectAgreementResidual: number;
    maxDirectReferenceInterfaceConditionNumber: number;
    maxProjectedInterfaceConditionNumber: number;
    maxRedhefferDenominatorConditionNumber: number;
    directLayerScatteringResidual: number;
    modalBasisMismatchResidual: number;
    selfLayerReflectionResidual: number | null;
    selfLayerTransmissionResidual: number | null;
    propagationPassivityExcess: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-221-biorthogonal-layer-smatrix" | "RCWA-237-li-factorized-mode-tracking" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dBiorthogonalLayerSMatrixLimitations = [
  "This composes a finite 2D vector RCWA layer from dual-projected left/right interface solves and modal propagation.",
  "It validates homogeneous self-layers against propagation-only transmission, compares the dual-basis cascade against the direct layer S-matrix diagnostic, and reports Redheffer denominator conditioning.",
  "Patterned use remains diagnostic-only until Li-factorized left/right eigenvectors, patterned mode tracking, and external patterned order benchmarks validate the layer solve."
] as const;

export function diagnoseVectorRcwa2dBiorthogonalLayerSMatrix(
  spec: VectorRcwa2dBiorthogonalLayerSMatrixDiagnosticSpec
): VectorRcwa2dBiorthogonalLayerSMatrixDiagnostic {
  const leftBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.leftExterior);
  const layerBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.layer);
  const rightBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.rightExterior);
  validateCompatibleSizes(leftBasis.vectorBlockSize, layerBasis.vectorBlockSize, rightBasis.vectorBlockSize);
  const size = layerBasis.vectorBlockSize;
  const biorthogonalLayerTolerance = spec.biorthogonalLayerTolerance
    ?? Math.max(leftBasis.admittanceTolerance, layerBasis.admittanceTolerance, rightBasis.admittanceTolerance);
  const layerModeBasis = diagnoseVectorRcwa2dModeBasis(spec.layer);
  const leftInterface = diagnoseVectorRcwa2dBiorthogonalInterfaceMatchingFromBases({
    id: `${spec.id}-left-interface`,
    label: `${spec.label} left interface`,
    left: leftBasis,
    right: layerBasis,
    biorthogonalInterfaceTolerance: biorthogonalLayerTolerance
  });
  const rightInterface = diagnoseVectorRcwa2dBiorthogonalInterfaceMatchingFromBases({
    id: `${spec.id}-right-interface`,
    label: `${spec.label} right interface`,
    left: layerBasis,
    right: rightBasis,
    biorthogonalInterfaceTolerance: biorthogonalLayerTolerance
  });
  const directLayer = diagnoseVectorRcwa2dLayerSMatrix({
    id: `${spec.id}-direct-layer-reference`,
    label: `${spec.label} direct layer reference`,
    leftExterior: spec.leftExterior,
    layer: spec.layer,
    rightExterior: spec.rightExterior,
    tolerance: biorthogonalLayerTolerance,
    includeModeSortingEvidence: false
  });
  const propagation = propagationScattering(size, layerModeBasis.matrices.propagationDiagonal);
  const cascade = cascadeScatteringMatricesWithDiagnostics(size, [
    scatteringMatrixFrom(leftInterface.scattering, size),
    propagation,
    scatteringMatrixFrom(rightInterface.scattering, size)
  ]);
  const combined = cascade.scattering;
  const scattering = {
    s11: combined.s11,
    s12: combined.s12,
    s21: combined.s21,
    s22: combined.s22
  };
  const modalBasisMismatchResidual = basisMismatchResidual(leftBasis, layerBasis, rightBasis);
  const homogeneousSelfLayer = modalBasisMismatchResidual <= biorthogonalLayerTolerance
    && leftBasis.assemblyKind === "homogeneous"
    && layerBasis.assemblyKind === "homogeneous"
    && rightBasis.assemblyKind === "homogeneous";
  const assemblyKind = leftBasis.assemblyKind === "homogeneous" && layerBasis.assemblyKind === "homogeneous" && rightBasis.assemblyKind === "homogeneous"
    ? homogeneousSelfLayer ? "homogeneous-self-layer" as const : "homogeneous-layer" as const
    : "patterned-or-truncated-layer" as const;
  const residuals = {
    leftProjectedInterfaceResidual: Math.max(leftInterface.residuals.leftProjectedEquationResidual, leftInterface.residuals.rightProjectedEquationResidual),
    rightProjectedInterfaceResidual: Math.max(rightInterface.residuals.leftProjectedEquationResidual, rightInterface.residuals.rightProjectedEquationResidual),
    leftInterfaceDirectAgreementResidual: leftInterface.residuals.referenceScatteringResidual,
    rightInterfaceDirectAgreementResidual: rightInterface.residuals.referenceScatteringResidual,
    maxDirectReferenceInterfaceConditionNumber: Math.max(
      leftInterface.residuals.directReferenceSystemConditionNumber,
      rightInterface.residuals.directReferenceSystemConditionNumber
    ),
    maxProjectedInterfaceConditionNumber: Math.max(
      leftInterface.residuals.leftProjectedSystemConditionNumber,
      leftInterface.residuals.rightProjectedSystemConditionNumber,
      rightInterface.residuals.leftProjectedSystemConditionNumber,
      rightInterface.residuals.rightProjectedSystemConditionNumber
    ),
    maxRedhefferDenominatorConditionNumber: cascade.maxRedhefferDenominatorConditionNumber,
    directLayerScatteringResidual: scatteringResidual(scattering, directLayer.scattering),
    modalBasisMismatchResidual,
    selfLayerReflectionResidual: homogeneousSelfLayer
      ? Math.max(maxComplexMatrixAbs(scattering.s11), maxComplexMatrixAbs(scattering.s22))
      : null,
    selfLayerTransmissionResidual: homogeneousSelfLayer
      ? Math.max(
          maxComplexMatrixAbs(subtractComplexMatrices(scattering.s12, layerModeBasis.matrices.propagationDiagonal)),
          maxComplexMatrixAbs(subtractComplexMatrices(scattering.s21, layerModeBasis.matrices.propagationDiagonal))
        )
      : null,
    propagationPassivityExcess: Math.max(0, layerModeBasis.residuals.maxPropagationMagnitude - 1),
    patternedProductionBlocker: assemblyKind === "patterned-or-truncated-layer" ? 1 : 0
  };
  const warnings = [
    ...prefixedWarnings("left-interface", leftInterface.warnings),
    ...prefixedWarnings("right-interface", rightInterface.warnings),
    ...prefixedWarnings("direct-layer-reference", directLayer.warnings),
    ...residualWarnings(residuals, biorthogonalLayerTolerance),
    ...patternedWarnings(assemblyKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalLayerSMatrixDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-biorthogonal-layer-smatrix-diagnostic.v0" as const,
    method: "dual-projected-interface-propagation-interface-redheffer" as const,
    assemblyKind,
    vectorBlockSize: size,
    biorthogonalLayerTolerance,
    leftInterfaceHash: leftInterface.resultHash,
    rightInterfaceHash: rightInterface.resultHash,
    directLayerSMatrixHash: directLayer.resultHash,
    layerModeBasisHash: layerModeBasis.resultHash,
    scattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-221-biorthogonal-layer-smatrix" as const,
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dBiorthogonalLayerSMatrixLimitations]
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

function scatteringResidual(left: VectorRcwa2dInterfaceScatteringBlocks, right: VectorRcwa2dInterfaceScatteringBlocks): number {
  return Math.max(
    maxComplexMatrixAbs(subtractComplexMatrices(left.s11, right.s11)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s12, right.s12)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s21, right.s21)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.s22, right.s22))
  );
}

function basisMismatchResidual(
  left: VectorRcwa2dAdmittanceBasisDiagnostic,
  layer: VectorRcwa2dAdmittanceBasisDiagnostic,
  right: VectorRcwa2dAdmittanceBasisDiagnostic
): number {
  return Math.max(
    maxComplexMatrixAbs(subtractComplexMatrices(left.matrices.electricBoundaryBasis, layer.matrices.electricBoundaryBasis)),
    maxComplexMatrixAbs(subtractComplexMatrices(right.matrices.electricBoundaryBasis, layer.matrices.electricBoundaryBasis)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.matrices.magneticBoundaryBasis, layer.matrices.magneticBoundaryBasis)),
    maxComplexMatrixAbs(subtractComplexMatrices(right.matrices.magneticBoundaryBasis, layer.matrices.magneticBoundaryBasis))
  );
}

function validateCompatibleSizes(left: number, layer: number, right: number): void {
  if (left !== layer || right !== layer) throw new Error(`2D biorthogonal layer S-matrix requires matching modal sizes, got ${left}, ${layer}, ${right}`);
}

function prefixedWarnings(prefix: string, warnings: readonly string[]): string[] {
  return warnings.map((warning) => `${prefix}: ${warning}`);
}

function residualWarnings(
  residuals: VectorRcwa2dBiorthogonalLayerSMatrixDiagnostic["residuals"],
  tolerance: number
): string[] {
  const warnings: string[] = [];
  if (residuals.leftProjectedInterfaceResidual > tolerance) warnings.push(`left biorthogonal interface residual ${residuals.leftProjectedInterfaceResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightProjectedInterfaceResidual > tolerance) warnings.push(`right biorthogonal interface residual ${residuals.rightProjectedInterfaceResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.leftInterfaceDirectAgreementResidual > tolerance) warnings.push(`left biorthogonal/direct interface residual ${residuals.leftInterfaceDirectAgreementResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightInterfaceDirectAgreementResidual > tolerance) warnings.push(`right biorthogonal/direct interface residual ${residuals.rightInterfaceDirectAgreementResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxDirectReferenceInterfaceConditionNumber) || residuals.maxDirectReferenceInterfaceConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max biorthogonal layer direct-reference interface condition estimate ${residuals.maxDirectReferenceInterfaceConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxProjectedInterfaceConditionNumber) || residuals.maxProjectedInterfaceConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max biorthogonal layer projected interface condition estimate ${residuals.maxProjectedInterfaceConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxRedhefferDenominatorConditionNumber) || residuals.maxRedhefferDenominatorConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max biorthogonal layer Redheffer denominator condition estimate ${residuals.maxRedhefferDenominatorConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (residuals.directLayerScatteringResidual > tolerance) warnings.push(`biorthogonal/direct layer S-matrix residual ${residuals.directLayerScatteringResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfLayerReflectionResidual !== null && residuals.selfLayerReflectionResidual > tolerance) warnings.push(`biorthogonal self-layer reflection residual ${residuals.selfLayerReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfLayerTransmissionResidual !== null && residuals.selfLayerTransmissionResidual > tolerance) warnings.push(`biorthogonal self-layer transmission residual ${residuals.selfLayerTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.propagationPassivityExcess > tolerance) warnings.push(`biorthogonal layer propagation passivity excess ${residuals.propagationPassivityExcess.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dBiorthogonalLayerSMatrixDiagnostic["assemblyKind"]): string[] {
  if (kind !== "patterned-or-truncated-layer") return [];
  return ["Patterned biorthogonal finite-layer S-matrix is diagnostic-only until Li-factorized mode tracking and external patterned order benchmarks validate the layer solve."];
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
  residuals: VectorRcwa2dBiorthogonalLayerSMatrixDiagnostic["residuals"]
): VectorRcwa2dBiorthogonalLayerSMatrixDiagnostic["residuals"] {
  return {
    leftProjectedInterfaceResidual: round(residuals.leftProjectedInterfaceResidual),
    rightProjectedInterfaceResidual: round(residuals.rightProjectedInterfaceResidual),
    leftInterfaceDirectAgreementResidual: round(residuals.leftInterfaceDirectAgreementResidual),
    rightInterfaceDirectAgreementResidual: round(residuals.rightInterfaceDirectAgreementResidual),
    maxDirectReferenceInterfaceConditionNumber: round(residuals.maxDirectReferenceInterfaceConditionNumber),
    maxProjectedInterfaceConditionNumber: round(residuals.maxProjectedInterfaceConditionNumber),
    maxRedhefferDenominatorConditionNumber: round(residuals.maxRedhefferDenominatorConditionNumber),
    directLayerScatteringResidual: round(residuals.directLayerScatteringResidual),
    modalBasisMismatchResidual: round(residuals.modalBasisMismatchResidual),
    selfLayerReflectionResidual: residuals.selfLayerReflectionResidual === null ? null : round(residuals.selfLayerReflectionResidual),
    selfLayerTransmissionResidual: residuals.selfLayerTransmissionResidual === null ? null : round(residuals.selfLayerTransmissionResidual),
    propagationPassivityExcess: round(residuals.propagationPassivityExcess),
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
