import { describe, expect, it } from "vitest";
import { cdiv, complex } from "../complex";
import { l4MaterialSamples, relativePermittivityFromIndex } from "../materials";
import { binaryLamellarPermittivityCoefficient } from "./fourierConvolution";
import {
  rectangularInclusionConvolutionMatrix2D,
  rectangularInclusionInversePermittivityCoefficient2D,
  rectangularInclusionPermittivityCoefficient2D
} from "./fourierConvolution2d";
import { createRectangularHarmonicLattice2D } from "./harmonics2d";

describe("2D RCWA Fourier convolution", () => {
  const spec = {
    fillFactorX: 0.4,
    fillFactorY: 0.5,
    inclusionMaterial: l4MaterialSamples.sio2,
    backgroundMaterial: l4MaterialSamples.air
  };

  it("returns the area-weighted planar coefficient at zero order", () => {
    const coefficient = rectangularInclusionPermittivityCoefficient2D(spec, 0, 0);
    const epsInclusion = relativePermittivityFromIndex(l4MaterialSamples.sio2.refractiveIndex);
    const epsBackground = relativePermittivityFromIndex(l4MaterialSamples.air.refractiveIndex);
    const fill = spec.fillFactorX * spec.fillFactorY;

    expect(coefficient.re).toBeCloseTo(epsBackground.re + (epsInclusion.re - epsBackground.re) * fill, 12);
    expect(coefficient.im).toBeCloseTo(0, 12);
  });

  it("reduces to the 1D lamellar coefficient when the inclusion fills y", () => {
    const coefficient = rectangularInclusionPermittivityCoefficient2D({
      ...spec,
      fillFactorY: 1
    }, 2, 0);
    const lamellar = binaryLamellarPermittivityCoefficient({
      dutyCycle: spec.fillFactorX,
      gratingMaterial: spec.inclusionMaterial,
      backgroundMaterial: spec.backgroundMaterial
    }, 2);

    expect(coefficient.re).toBeCloseTo(lamellar.re, 12);
    expect(coefficient.im).toBeCloseTo(lamellar.im, 12);
  });

  it("builds a 2D block-Toeplitz convolution matrix over harmonic differences", () => {
    const lattice = createRectangularHarmonicLattice2D({ countX: 3, countY: 3 });
    const matrix = rectangularInclusionConvolutionMatrix2D(spec, lattice);
    const row = lattice.harmonics.find((item) => item.mx === 1 && item.my === 0)!;
    const col = lattice.harmonics.find((item) => item.mx === -1 && item.my === 1)!;
    const expected = rectangularInclusionPermittivityCoefficient2D(spec, 2, -1);

    expect(matrix).toHaveLength(9);
    expect(matrix[0]).toHaveLength(9);
    expect(matrix[row.index]![col.index]!.re).toBeCloseTo(expected.re, 12);
    expect(matrix[row.index]![col.index]!.im).toBeCloseTo(expected.im, 12);
  });

  it("supports inverse-permittivity coefficients for vector factorization foundations", () => {
    const coefficient = rectangularInclusionInversePermittivityCoefficient2D({
      fillFactorX: 1,
      fillFactorY: 1,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air
    }, 0, 0);
    const epsInclusion = relativePermittivityFromIndex(l4MaterialSamples.sio2.refractiveIndex);
    const expected = cdiv(complex(1), epsInclusion);

    expect(coefficient.re).toBeCloseTo(expected.re, 12);
    expect(coefficient.im).toBeCloseTo(expected.im, 12);
  });
});
