import { cdiv, complex, type Complex } from "../complex";
import { relativePermittivityFromIndex, type MaxwellMaterialSample } from "../materials";
import type { ComplexMatrix } from "./rcwaMath";
import { zeroComplexMatrix } from "./rcwaMath";
import type { RcwaHarmonic2D, RcwaHarmonicLattice2D } from "./harmonics2d";

export type RectangularInclusionFourier2DSpec = {
  fillFactorX: number;
  fillFactorY: number;
  inclusionMaterial: MaxwellMaterialSample;
  backgroundMaterial: MaxwellMaterialSample;
};

export function rectangularInclusionPermittivityCoefficient2D(
  spec: RectangularInclusionFourier2DSpec,
  deltaMx: number,
  deltaMy: number
): Complex {
  return rectangularInclusionMaterialCoefficient2D(spec, deltaMx, deltaMy, "epsilon");
}

export function rectangularInclusionInversePermittivityCoefficient2D(
  spec: RectangularInclusionFourier2DSpec,
  deltaMx: number,
  deltaMy: number
): Complex {
  return rectangularInclusionMaterialCoefficient2D(spec, deltaMx, deltaMy, "inverse-epsilon");
}

export function rectangularInclusionConvolutionMatrix2D(
  spec: RectangularInclusionFourier2DSpec,
  lattice: RcwaHarmonicLattice2D
): ComplexMatrix {
  return rectangularInclusionToeplitzMatrix2D(spec, lattice, "epsilon");
}

export function rectangularInclusionInversePermittivityConvolutionMatrix2D(
  spec: RectangularInclusionFourier2DSpec,
  lattice: RcwaHarmonicLattice2D
): ComplexMatrix {
  return rectangularInclusionToeplitzMatrix2D(spec, lattice, "inverse-epsilon");
}

function rectangularInclusionMaterialCoefficient2D(
  spec: RectangularInclusionFourier2DSpec,
  deltaMx: number,
  deltaMy: number,
  quantity: "epsilon" | "inverse-epsilon"
): Complex {
  validateFill(spec.fillFactorX, "fillFactorX");
  validateFill(spec.fillFactorY, "fillFactorY");
  const epsInclusion = relativePermittivityFromIndex(spec.inclusionMaterial.refractiveIndex);
  const epsBackground = relativePermittivityFromIndex(spec.backgroundMaterial.refractiveIndex);
  const inclusion = quantity === "epsilon" ? epsInclusion : cdiv(complex(1), epsInclusion);
  const background = quantity === "epsilon" ? epsBackground : cdiv(complex(1), epsBackground);
  const delta = complex(inclusion.re - background.re, inclusion.im - background.im);
  const shape = rectangularPulseCoefficient(deltaMx, spec.fillFactorX) * rectangularPulseCoefficient(deltaMy, spec.fillFactorY);
  if (deltaMx === 0 && deltaMy === 0) {
    return complex(background.re + delta.re * shape, background.im + delta.im * shape);
  }
  return complex(delta.re * shape, delta.im * shape);
}

function rectangularInclusionToeplitzMatrix2D(
  spec: RectangularInclusionFourier2DSpec,
  lattice: RcwaHarmonicLattice2D,
  quantity: "epsilon" | "inverse-epsilon"
): ComplexMatrix {
  const matrix = zeroComplexMatrix(lattice.count, lattice.count);
  for (const row of lattice.harmonics) {
    for (const col of lattice.harmonics) {
      matrix[row.index]![col.index] = coefficientFor(spec, row, col, quantity);
    }
  }
  return matrix;
}

function coefficientFor(
  spec: RectangularInclusionFourier2DSpec,
  row: RcwaHarmonic2D,
  col: RcwaHarmonic2D,
  quantity: "epsilon" | "inverse-epsilon"
): Complex {
  return rectangularInclusionMaterialCoefficient2D(spec, row.mx - col.mx, row.my - col.my, quantity);
}

function rectangularPulseCoefficient(order: number, fillFactor: number): number {
  if (order === 0) return fillFactor;
  return Math.sin(Math.PI * order * fillFactor) / (Math.PI * order);
}

function validateFill(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new Error(`${label} must be between 0 and 1`);
}
