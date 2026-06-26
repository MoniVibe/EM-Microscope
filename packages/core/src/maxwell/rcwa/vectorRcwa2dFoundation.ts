import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { complex, cround, type Complex } from "../complex";
import { type MaxwellMaterialSample } from "../materials";
import { rectangularInclusionConvolutionMatrix2D, rectangularInclusionInversePermittivityConvolutionMatrix2D } from "./fourierConvolution2d";
import { createRectangularHarmonicLattice2D, normalizedTransverseWavevectors2D, type RcwaHarmonicLattice2D, type RcwaNormalizedTransverseWavevector2D } from "./harmonics2d";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";

export type VectorRcwa2dFoundationSpec = {
  id: string;
  label: string;
  wavelengthM: number;
  periodXM: number;
  periodYM: number;
  thetaRad: number;
  phiRad: number;
  harmonicCountX: number;
  harmonicCountY?: number;
  superstrate: MaxwellMaterialSample;
  inclusionMaterial: MaxwellMaterialSample;
  backgroundMaterial: MaxwellMaterialSample;
  fillFactorX: number;
  fillFactorY: number;
};

export type VectorRcwa2dFoundation = {
  schema: "emmicro.maxwell.rcwa.vector2dFoundation.v1";
  id: string;
  label: string;
  status: "foundation-ready";
  solverVersion: "emmicro.rcwa-2d.vector-foundation.v0";
  wavelengthM: number;
  periodXM: number;
  periodYM: number;
  lattice: RcwaHarmonicLattice2D;
  transverseWavevectors: RcwaNormalizedTransverseWavevector2D[];
  scalarMatrixSize: number;
  vectorBlockSize: number;
  matrices: {
    normalizedKxDiagonal: ComplexMatrix;
    normalizedKyDiagonal: ComplexMatrix;
    epsilonConvolution: ComplexMatrix;
    inverseEpsilonConvolution: ComplexMatrix;
  };
  blockedUntil: Array<"RCWA-200-vector-eigensystem" | "RCWA-210-li-factorization-validation" | "RCWA-220-2d-layer-smatrix" | "RCWA-230-2d-stack-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dFoundationLimitations = [
  "This builds the 2D harmonic lattice, transverse wavevector diagonals, and rectangular-inclusion convolution matrices for vector RCWA.",
  "It does not solve the 2D Maxwell eigenproblem or emit reflected/transmitted vector diffraction orders.",
  "Li inverse/factorized products, conical cross-polarized layer modes, stable 2D S-matrix cascading, and external crossed-grating benchmarks remain gated."
] as const;

export function buildVectorRcwa2dFoundation(spec: VectorRcwa2dFoundationSpec): VectorRcwa2dFoundation {
  validateFoundationSpec(spec);
  const lattice = createRectangularHarmonicLattice2D({
    countX: spec.harmonicCountX,
    countY: spec.harmonicCountY ?? spec.harmonicCountX
  });
  const transverseWavevectors = normalizedTransverseWavevectors2D({
    lattice,
    wavelengthM: spec.wavelengthM,
    periodXM: spec.periodXM,
    periodYM: spec.periodYM,
    incidentIndex: spec.superstrate.refractiveIndex.n,
    thetaRad: spec.thetaRad,
    phiRad: spec.phiRad
  });
  const matrixSpec = {
    fillFactorX: spec.fillFactorX,
    fillFactorY: spec.fillFactorY,
    inclusionMaterial: spec.inclusionMaterial,
    backgroundMaterial: spec.backgroundMaterial
  };
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dFoundation.v1" as const,
    id: spec.id,
    label: spec.label,
    status: "foundation-ready" as const,
    solverVersion: "emmicro.rcwa-2d.vector-foundation.v0" as const,
    wavelengthM: spec.wavelengthM,
    periodXM: spec.periodXM,
    periodYM: spec.periodYM,
    lattice,
    transverseWavevectors,
    scalarMatrixSize: lattice.count,
    vectorBlockSize: lattice.count * 2,
    matrices: {
      normalizedKxDiagonal: diagonalMatrix(transverseWavevectors.map((item) => complex(item.normalizedKx))),
      normalizedKyDiagonal: diagonalMatrix(transverseWavevectors.map((item) => complex(item.normalizedKy))),
      epsilonConvolution: rectangularInclusionConvolutionMatrix2D(matrixSpec, lattice),
      inverseEpsilonConvolution: rectangularInclusionInversePermittivityConvolutionMatrix2D(matrixSpec, lattice)
    },
    blockedUntil: [
      "RCWA-200-vector-eigensystem" as const,
      "RCWA-210-li-factorization-validation" as const,
      "RCWA-220-2d-layer-smatrix" as const,
      "RCWA-230-2d-stack-validation" as const
    ],
    limitations: [...vectorRcwa2dFoundationLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      transverseWavevectors: draft.transverseWavevectors.map((item) => ({
        ...item,
        normalizedKx: round(item.normalizedKx),
        normalizedKy: round(item.normalizedKy)
      })),
      matrices: {
        normalizedKxDiagonal: roundComplexMatrix(draft.matrices.normalizedKxDiagonal),
        normalizedKyDiagonal: roundComplexMatrix(draft.matrices.normalizedKyDiagonal),
        epsilonConvolution: roundComplexMatrix(draft.matrices.epsilonConvolution),
        inverseEpsilonConvolution: roundComplexMatrix(draft.matrices.inverseEpsilonConvolution)
      }
    }))
  };
}

function diagonalMatrix(values: readonly Complex[]): ComplexMatrix {
  const matrix = zeroComplexMatrix(values.length, values.length);
  for (let index = 0; index < values.length; index += 1) matrix[index]![index] = values[index]!;
  return matrix;
}

function validateFoundationSpec(spec: VectorRcwa2dFoundationSpec): void {
  if (spec.wavelengthM <= 0 || !Number.isFinite(spec.wavelengthM)) throw new Error("2D RCWA foundation wavelengthM must be positive");
  if (spec.periodXM <= 0 || !Number.isFinite(spec.periodXM)) throw new Error("2D RCWA foundation periodXM must be positive");
  if (spec.periodYM <= 0 || !Number.isFinite(spec.periodYM)) throw new Error("2D RCWA foundation periodYM must be positive");
  if (!Number.isFinite(spec.thetaRad) || Math.abs(spec.thetaRad) >= Math.PI / 2) throw new Error("2D RCWA foundation thetaRad must be finite and below grazing");
  if (!Number.isFinite(spec.phiRad)) throw new Error("2D RCWA foundation phiRad must be finite");
  if (!Number.isFinite(spec.fillFactorX) || spec.fillFactorX < 0 || spec.fillFactorX > 1) throw new Error("2D RCWA foundation fillFactorX must be between 0 and 1");
  if (!Number.isFinite(spec.fillFactorY) || spec.fillFactorY < 0 || spec.fillFactorY > 1) throw new Error("2D RCWA foundation fillFactorY must be between 0 and 1");
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
