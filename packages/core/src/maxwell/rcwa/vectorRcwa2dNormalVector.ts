import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cadd, cconj, complex, cround, csub, type Complex } from "../complex";
import type { RcwaHarmonic2D, RcwaHarmonicLattice2D } from "./harmonics2d";
import { createRectangularHarmonicLattice2D } from "./harmonics2d";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";

export type RectangularNormalVector2DSpec = {
  id: string;
  label: string;
  fillFactorX: number;
  fillFactorY: number;
  harmonicCountX: number;
  harmonicCountY?: number;
  tolerance?: number;
};

export type RectangularNormalVectorEdge = {
  id: "left" | "right" | "bottom" | "top";
  normal: readonly [number, number];
  center: readonly [number, number];
  lengthFraction: number;
};

export type NormalVectorFourierCoefficient2D = {
  mx: number;
  my: number;
  nx: Complex;
  ny: Complex;
};

export type VectorRcwa2dNormalVectorDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dNormalVectorDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.normal-vector-geometry.v0";
  lattice: RcwaHarmonicLattice2D;
  edgeCount: number;
  perimeterFraction: number;
  edges: RectangularNormalVectorEdge[];
  coefficients: NormalVectorFourierCoefficient2D[];
  matrices: {
    normalXConvolution: ComplexMatrix;
    normalYConvolution: ComplexMatrix;
  };
  residuals: {
    closedBoundaryNormalResidual: number;
    conjugateSymmetryResidual: number;
  };
  tolerance: number;
  warnings: string[];
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dNormalVectorLimitations = [
  "This computes deterministic axis-aligned rectangular interface normals for normal-vector Li-factorization scaffolding.",
  "The coefficients are boundary-moment geometry data, not a completed normal-vector field smoothing or patterned vector eigensolver.",
  "Curved, rotated, polygonal, overlapping, and normal-vector-field optimization workflows remain gated."
] as const;

export function analyzeRectangularNormalVector2D(spec: RectangularNormalVector2DSpec): VectorRcwa2dNormalVectorDiagnostic {
  validateSpec(spec);
  const tolerance = spec.tolerance ?? 1e-12;
  const lattice = createRectangularHarmonicLattice2D({
    countX: spec.harmonicCountX,
    countY: spec.harmonicCountY ?? spec.harmonicCountX
  });
  const edges = rectangleEdges(spec.fillFactorX, spec.fillFactorY);
  const perimeterFraction = edges.reduce((sum, edge) => sum + edge.lengthFraction, 0);
  const coefficients = lattice.harmonics.map((harmonic) => coefficientFor(harmonic, spec.fillFactorX, spec.fillFactorY, perimeterFraction));
  const residuals = {
    closedBoundaryNormalResidual: closedBoundaryNormalResidual(coefficients, lattice.zeroOrderIndex),
    conjugateSymmetryResidual: conjugateSymmetryResidual(coefficients)
  };
  const warnings: string[] = [];
  if (residuals.closedBoundaryNormalResidual > tolerance) {
    warnings.push(`Closed-boundary normal residual ${residuals.closedBoundaryNormalResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.conjugateSymmetryResidual > tolerance) {
    warnings.push(`Normal-vector conjugate symmetry residual ${residuals.conjugateSymmetryResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dNormalVectorDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.normal-vector-geometry.v0" as const,
    lattice,
    edgeCount: edges.length,
    perimeterFraction,
    edges,
    coefficients,
    matrices: {
      normalXConvolution: normalConvolutionMatrix(lattice, coefficients, "nx"),
      normalYConvolution: normalConvolutionMatrix(lattice, coefficients, "ny")
    },
    residuals,
    tolerance,
    warnings,
    limitations: [...vectorRcwa2dNormalVectorLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      perimeterFraction: round(draft.perimeterFraction),
      coefficients: draft.coefficients.map(roundCoefficient),
      matrices: {
        normalXConvolution: roundComplexMatrix(draft.matrices.normalXConvolution),
        normalYConvolution: roundComplexMatrix(draft.matrices.normalYConvolution)
      },
      residuals: {
        closedBoundaryNormalResidual: round(draft.residuals.closedBoundaryNormalResidual),
        conjugateSymmetryResidual: round(draft.residuals.conjugateSymmetryResidual)
      }
    }))
  };
}

function rectangleEdges(fillFactorX: number, fillFactorY: number): RectangularNormalVectorEdge[] {
  if (fillFactorX <= 0 || fillFactorY <= 0 || fillFactorX >= 1 || fillFactorY >= 1) return [];
  return [
    { id: "left", normal: [-1, 0], center: [-fillFactorX / 2, 0], lengthFraction: fillFactorY },
    { id: "right", normal: [1, 0], center: [fillFactorX / 2, 0], lengthFraction: fillFactorY },
    { id: "bottom", normal: [0, -1], center: [0, -fillFactorY / 2], lengthFraction: fillFactorX },
    { id: "top", normal: [0, 1], center: [0, fillFactorY / 2], lengthFraction: fillFactorX }
  ];
}

function coefficientFor(harmonic: RcwaHarmonic2D, fillFactorX: number, fillFactorY: number, perimeterFraction: number): NormalVectorFourierCoefficient2D {
  if (perimeterFraction <= 0) return { mx: harmonic.mx, my: harmonic.my, nx: complex(0), ny: complex(0) };
  const nx = complex(
    0,
    (-2 * fillFactorY * Math.sin(Math.PI * harmonic.mx * fillFactorX) * sinc(harmonic.my * fillFactorY)) / perimeterFraction
  );
  const ny = complex(
    0,
    (-2 * fillFactorX * Math.sin(Math.PI * harmonic.my * fillFactorY) * sinc(harmonic.mx * fillFactorX)) / perimeterFraction
  );
  return { mx: harmonic.mx, my: harmonic.my, nx, ny };
}

function sinc(value: number): number {
  if (Math.abs(value) <= 1e-14) return 1;
  return Math.sin(Math.PI * value) / (Math.PI * value);
}

function normalConvolutionMatrix(lattice: RcwaHarmonicLattice2D, coefficients: readonly NormalVectorFourierCoefficient2D[], component: "nx" | "ny"): ComplexMatrix {
  const byOrder = new Map<string, Complex>();
  for (const coefficient of coefficients) byOrder.set(key(coefficient.mx, coefficient.my), coefficient[component]);
  const matrix = zeroComplexMatrix(lattice.count, lattice.count);
  for (const row of lattice.harmonics) {
    for (const col of lattice.harmonics) {
      matrix[row.index]![col.index] = byOrder.get(key(row.mx - col.mx, row.my - col.my)) ?? complex(0);
    }
  }
  return matrix;
}

function closedBoundaryNormalResidual(coefficients: readonly NormalVectorFourierCoefficient2D[], zeroOrderIndex: number): number {
  const zero = coefficients[zeroOrderIndex];
  if (!zero) return Number.POSITIVE_INFINITY;
  return Math.max(cabs(zero.nx), cabs(zero.ny));
}

function conjugateSymmetryResidual(coefficients: readonly NormalVectorFourierCoefficient2D[]): number {
  const byOrder = new Map<string, NormalVectorFourierCoefficient2D>();
  for (const coefficient of coefficients) byOrder.set(key(coefficient.mx, coefficient.my), coefficient);
  let residual = 0;
  for (const coefficient of coefficients) {
    const opposite = byOrder.get(key(-coefficient.mx, -coefficient.my));
    if (!opposite) continue;
    residual = Math.max(
      residual,
      cabs(csub(coefficient.nx, cconj(opposite.nx))),
      cabs(csub(coefficient.ny, cconj(opposite.ny)))
    );
  }
  return residual;
}

function key(mx: number, my: number): string {
  return `${mx},${my}`;
}

function validateSpec(spec: RectangularNormalVector2DSpec): void {
  if (!Number.isFinite(spec.fillFactorX) || spec.fillFactorX < 0 || spec.fillFactorX > 1) throw new Error("normal-vector fillFactorX must be between 0 and 1");
  if (!Number.isFinite(spec.fillFactorY) || spec.fillFactorY < 0 || spec.fillFactorY > 1) throw new Error("normal-vector fillFactorY must be between 0 and 1");
}

function roundCoefficient(coefficient: NormalVectorFourierCoefficient2D): NormalVectorFourierCoefficient2D {
  return {
    ...coefficient,
    nx: cround(coefficient.nx),
    ny: cround(coefficient.ny)
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
