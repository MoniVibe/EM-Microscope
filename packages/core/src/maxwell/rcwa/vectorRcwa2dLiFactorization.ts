import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cneg, cround } from "../complex";
import { identityComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  invertComplexMatrix,
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import {
  analyzeVectorRcwa2dFactorization,
  type VectorRcwa2dFactorizationDiagnostic
} from "./vectorRcwa2dFactorization";
import { buildVectorRcwa2dFoundation, type VectorRcwa2dFoundationSpec } from "./vectorRcwa2dFoundation";
import {
  analyzeRectangularNormalVector2D,
  type VectorRcwa2dNormalVectorDiagnostic
} from "./vectorRcwa2dNormalVector";

export type VectorRcwa2dLiFactorizationDiagnosticSpec = VectorRcwa2dFoundationSpec & {
  tolerance?: number;
  liFactorizationTolerance?: number;
};

export type VectorRcwa2dLiFactorizationDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiFactorizationDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-factorization-diagnostic.v0";
  method: "normal-vector-popov-neviere-li-permittivity-candidate";
  foundationHash: string;
  factorizationDiagnosticHash: string;
  normalVectorDiagnosticHash: string;
  assemblyKind: "homogeneous" | "patterned-or-truncated";
  scalarMatrixSize: number;
  vectorBlockSize: number;
  normalVectorEdgeCount: number;
  liFactorizationTolerance: number;
  matrices: {
    directVectorPermittivity: ComplexMatrix;
    inverseRuleVectorPermittivity: ComplexMatrix;
    deltaPermittivity: ComplexMatrix;
    normalProjector: ComplexMatrix;
    tangentProjector: ComplexMatrix;
    liFactorizedVectorPermittivity: ComplexMatrix;
  };
  residuals: {
    directInverseRuleResidual: number;
    normalProjectorIdempotenceResidual: number;
    tangentProjectorIdempotenceResidual: number;
    normalTangentOrthogonalityResidual: number;
    normalUnitMagnitudeResidual: number | null;
    liHomogeneousDirectResidual: number | null;
    liDirectDifferenceResidual: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-210-li-factorization-validation" | "RCWA-220-2d-layer-smatrix" | "RCWA-237-li-factorized-mode-tracking" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiFactorizationLimitations = [
  "This assembles a normal-vector Fourier-factorization candidate for the transverse 2D vector permittivity product using E - Delta*NxNx and -Delta*NxNy blocks, with Delta = <epsilon> - <1/epsilon>^-1.",
  "The homogeneous limit must reduce to the direct vector permittivity operator; patterned use reports normal-projector and direct/inverse-rule residuals before the candidate is wired into the P/Q eigen-operator.",
  "Patterned Li-factorized operator use remains blocked until the normal-vector field is validated, mode tracking is re-run on the factorized operator, and external 2D order benchmarks pass."
] as const;

export function diagnoseVectorRcwa2dLiFactorization(
  spec: VectorRcwa2dLiFactorizationDiagnosticSpec
): VectorRcwa2dLiFactorizationDiagnostic {
  const foundation = buildVectorRcwa2dFoundation(spec);
  const factorization = analyzeVectorRcwa2dFactorization({
    ...spec,
    tolerance: spec.liFactorizationTolerance ?? spec.tolerance
  });
  const normalVector = analyzeRectangularNormalVector2D({
    id: `${spec.id}-normal-vector`,
    label: `${spec.label} normal-vector geometry`,
    fillFactorX: spec.fillFactorX,
    fillFactorY: spec.fillFactorY,
    harmonicCountX: spec.harmonicCountX,
    harmonicCountY: spec.harmonicCountY,
    tolerance: spec.liFactorizationTolerance ?? spec.tolerance
  });
  const liFactorizationTolerance = spec.liFactorizationTolerance ?? spec.tolerance ?? 1e-9;
  const directEpsilon = foundation.matrices.epsilonConvolution;
  const inverseRuleEpsilon = invertComplexMatrix(foundation.matrices.inverseEpsilonConvolution);
  const delta = subtractComplexMatrices(directEpsilon, inverseRuleEpsilon);
  const normalProducts = normalProductMatrices(normalVector);
  const directVectorPermittivity = blockDiagonal(directEpsilon, directEpsilon);
  const inverseRuleVectorPermittivity = blockDiagonal(inverseRuleEpsilon, inverseRuleEpsilon);
  const normalProjector = blockMatrix(normalProducts);
  const vectorIdentity = identityComplexMatrix(foundation.vectorBlockSize);
  const tangentProjector = subtractComplexMatrices(vectorIdentity, normalProjector);
  const liFactorizedVectorPermittivity = blockMatrix({
    topLeft: subtractComplexMatrices(directEpsilon, multiplyComplexMatrices(delta, normalProducts.topLeft)),
    topRight: negateComplexMatrix(multiplyComplexMatrices(delta, normalProducts.topRight)),
    bottomLeft: negateComplexMatrix(multiplyComplexMatrices(delta, normalProducts.bottomLeft)),
    bottomRight: subtractComplexMatrices(directEpsilon, multiplyComplexMatrices(delta, normalProducts.bottomRight))
  });
  const assemblyKind = homogeneousKind(spec);
  const normalMagnitude = addMatrices(normalProducts.topLeft, normalProducts.bottomRight);
  const scalarIdentity = identityComplexMatrix(foundation.scalarMatrixSize);
  const residuals = {
    directInverseRuleResidual: maxComplexMatrixAbs(subtractComplexMatrices(directVectorPermittivity, inverseRuleVectorPermittivity)),
    normalProjectorIdempotenceResidual: maxComplexMatrixAbs(subtractComplexMatrices(
      multiplyComplexMatrices(normalProjector, normalProjector),
      normalProjector
    )),
    tangentProjectorIdempotenceResidual: maxComplexMatrixAbs(subtractComplexMatrices(
      multiplyComplexMatrices(tangentProjector, tangentProjector),
      tangentProjector
    )),
    normalTangentOrthogonalityResidual: maxComplexMatrixAbs(multiplyComplexMatrices(normalProjector, tangentProjector)),
    normalUnitMagnitudeResidual: assemblyKind === "patterned-or-truncated"
      ? maxComplexMatrixAbs(subtractComplexMatrices(normalMagnitude, scalarIdentity))
      : null,
    liHomogeneousDirectResidual: assemblyKind === "homogeneous"
      ? maxComplexMatrixAbs(subtractComplexMatrices(liFactorizedVectorPermittivity, directVectorPermittivity))
      : null,
    liDirectDifferenceResidual: maxComplexMatrixAbs(subtractComplexMatrices(liFactorizedVectorPermittivity, directVectorPermittivity)),
    patternedProductionBlocker: assemblyKind === "patterned-or-truncated" ? 1 : 0
  };
  const warnings = [
    ...factorization.warnings.map((warning) => `factorization: ${warning}`),
    ...normalVector.warnings.map((warning) => `normal-vector: ${warning}`),
    ...residualWarnings(residuals, liFactorizationTolerance)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiFactorizationDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-factorization-diagnostic.v0" as const,
    method: "normal-vector-popov-neviere-li-permittivity-candidate" as const,
    foundationHash: foundation.resultHash,
    factorizationDiagnosticHash: factorization.resultHash,
    normalVectorDiagnosticHash: normalVector.resultHash,
    assemblyKind,
    scalarMatrixSize: foundation.scalarMatrixSize,
    vectorBlockSize: foundation.vectorBlockSize,
    normalVectorEdgeCount: normalVector.edgeCount,
    liFactorizationTolerance,
    matrices: {
      directVectorPermittivity,
      inverseRuleVectorPermittivity,
      deltaPermittivity: delta,
      normalProjector,
      tangentProjector,
      liFactorizedVectorPermittivity
    },
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-210-li-factorization-validation" as const,
      "RCWA-220-2d-layer-smatrix" as const,
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dLiFactorizationLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      matrices: {
        directVectorPermittivity: roundComplexMatrix(draft.matrices.directVectorPermittivity),
        inverseRuleVectorPermittivity: roundComplexMatrix(draft.matrices.inverseRuleVectorPermittivity),
        deltaPermittivity: roundComplexMatrix(draft.matrices.deltaPermittivity),
        normalProjector: roundComplexMatrix(draft.matrices.normalProjector),
        tangentProjector: roundComplexMatrix(draft.matrices.tangentProjector),
        liFactorizedVectorPermittivity: roundComplexMatrix(draft.matrices.liFactorizedVectorPermittivity)
      },
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function normalProductMatrices(normalVector: VectorRcwa2dNormalVectorDiagnostic): {
  topLeft: ComplexMatrix;
  topRight: ComplexMatrix;
  bottomLeft: ComplexMatrix;
  bottomRight: ComplexMatrix;
} {
  const nx = normalVector.matrices.normalXConvolution;
  const ny = normalVector.matrices.normalYConvolution;
  return {
    topLeft: multiplyComplexMatrices(nx, nx),
    topRight: multiplyComplexMatrices(nx, ny),
    bottomLeft: multiplyComplexMatrices(ny, nx),
    bottomRight: multiplyComplexMatrices(ny, ny)
  };
}

function blockDiagonal(left: ComplexMatrix, right: ComplexMatrix): ComplexMatrix {
  const zero = zeroLike(left);
  return blockMatrix({
    topLeft: left,
    topRight: zero,
    bottomLeft: zero,
    bottomRight: right
  });
}

function blockMatrix(input: {
  topLeft: ComplexMatrix;
  topRight: ComplexMatrix;
  bottomLeft: ComplexMatrix;
  bottomRight: ComplexMatrix;
}): ComplexMatrix {
  const size = input.topLeft.length;
  const output = zeroLike(identityComplexMatrix(size * 2));
  setBlock(output, 0, 0, input.topLeft);
  setBlock(output, 0, size, input.topRight);
  setBlock(output, size, 0, input.bottomLeft);
  setBlock(output, size, size, input.bottomRight);
  return output;
}

function setBlock(target: ComplexMatrix, rowOffset: number, colOffset: number, block: ComplexMatrix): void {
  for (let row = 0; row < block.length; row += 1) {
    for (let col = 0; col < block[row]!.length; col += 1) {
      target[row + rowOffset]![col + colOffset] = block[row]![col]!;
    }
  }
}

function zeroLike(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map(() => ({ re: 0, im: 0 })));
}

function addMatrices(left: ComplexMatrix, right: ComplexMatrix): ComplexMatrix {
  return left.map((row, rowIndex) => row.map((value, colIndex) => ({
    re: value.re + right[rowIndex]![colIndex]!.re,
    im: value.im + right[rowIndex]![colIndex]!.im
  })));
}

function negateComplexMatrix(input: ComplexMatrix): ComplexMatrix {
  return input.map((row) => row.map(cneg));
}

function homogeneousKind(spec: VectorRcwa2dLiFactorizationDiagnosticSpec): "homogeneous" | "patterned-or-truncated" {
  if (sameMaterial(spec.inclusionMaterial, spec.backgroundMaterial)) return "homogeneous";
  if (approximately(spec.fillFactorX, 1) && approximately(spec.fillFactorY, 1)) return "homogeneous";
  if (approximately(spec.fillFactorX, 0) || approximately(spec.fillFactorY, 0)) return "homogeneous";
  return "patterned-or-truncated";
}

function sameMaterial(a: VectorRcwa2dFoundationSpec["inclusionMaterial"], b: VectorRcwa2dFoundationSpec["inclusionMaterial"]): boolean {
  return Math.abs(a.refractiveIndex.n - b.refractiveIndex.n) < 1e-14
    && Math.abs(a.refractiveIndex.k - b.refractiveIndex.k) < 1e-14;
}

function approximately(value: number, target: number): boolean {
  return Math.abs(value - target) < 1e-14;
}

function residualWarnings(residuals: VectorRcwa2dLiFactorizationDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.liHomogeneousDirectResidual !== null && residuals.liHomogeneousDirectResidual > tolerance) {
    warnings.push(`homogeneous Li-factorization direct residual ${residuals.liHomogeneousDirectResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.patternedProductionBlocker > 0) {
    warnings.push("Patterned normal-vector Li factorization is assembled as a candidate only; it is not wired into production P/Q operators until mode tracking and external 2D benchmarks validate it.");
  }
  if (residuals.normalUnitMagnitudeResidual !== null && residuals.normalUnitMagnitudeResidual > tolerance) {
    warnings.push(`normal-vector unit-magnitude residual ${residuals.normalUnitMagnitudeResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)} for the current deterministic rectangular normal field.`);
  }
  return warnings;
}

function roundResiduals(residuals: VectorRcwa2dLiFactorizationDiagnostic["residuals"]): VectorRcwa2dLiFactorizationDiagnostic["residuals"] {
  return {
    directInverseRuleResidual: round(residuals.directInverseRuleResidual),
    normalProjectorIdempotenceResidual: round(residuals.normalProjectorIdempotenceResidual),
    tangentProjectorIdempotenceResidual: round(residuals.tangentProjectorIdempotenceResidual),
    normalTangentOrthogonalityResidual: round(residuals.normalTangentOrthogonalityResidual),
    normalUnitMagnitudeResidual: residuals.normalUnitMagnitudeResidual === null ? null : round(residuals.normalUnitMagnitudeResidual),
    liHomogeneousDirectResidual: residuals.liHomogeneousDirectResidual === null ? null : round(residuals.liHomogeneousDirectResidual),
    liDirectDifferenceResidual: round(residuals.liDirectDifferenceResidual),
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
