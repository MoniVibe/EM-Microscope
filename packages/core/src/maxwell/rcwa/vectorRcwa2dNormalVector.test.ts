import { describe, expect, it } from "vitest";
import { analyzeRectangularNormalVector2D } from "./vectorRcwa2dNormalVector";

describe("2D normal-vector Li geometry diagnostics", () => {
  it("emits balanced normal-vector moments for an axis-aligned rectangular inclusion", () => {
    const diagnostic = analyzeRectangularNormalVector2D({
      id: "normal-vector-rectangle",
      label: "Normal vector rectangle",
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 5,
      harmonicCountY: 5,
      tolerance: 1e-12
    });
    const zero = diagnostic.coefficients[diagnostic.lattice.zeroOrderIndex]!;
    const plusX = diagnostic.coefficients.find((coefficient) => coefficient.mx === 1 && coefficient.my === 0)!;
    const minusX = diagnostic.coefficients.find((coefficient) => coefficient.mx === -1 && coefficient.my === 0)!;

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dNormalVectorDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.edgeCount).toBe(4);
    expect(diagnostic.perimeterFraction).toBeCloseTo(2, 12);
    expect(Math.hypot(zero.nx.re, zero.nx.im, zero.ny.re, zero.ny.im)).toBeLessThan(1e-12);
    expect(plusX.nx.im).not.toBe(0);
    expect(plusX.nx.im).toBeCloseTo(-minusX.nx.im, 12);
    expect(diagnostic.residuals.closedBoundaryNormalResidual).toBeLessThan(1e-12);
    expect(diagnostic.residuals.conjugateSymmetryResidual).toBeLessThan(1e-12);
  });

  it("returns zero boundary data for homogeneous full-cell fill", () => {
    const diagnostic = analyzeRectangularNormalVector2D({
      id: "normal-vector-full",
      label: "Normal vector full",
      fillFactorX: 1,
      fillFactorY: 1,
      harmonicCountX: 3,
      harmonicCountY: 3
    });

    expect(diagnostic.edgeCount).toBe(0);
    expect(diagnostic.perimeterFraction).toBe(0);
    expect(diagnostic.coefficients.every((coefficient) => coefficient.nx.re === 0 && coefficient.nx.im === 0 && coefficient.ny.re === 0 && coefficient.ny.im === 0)).toBe(true);
    expect(diagnostic.matrices.normalXConvolution.flat().every((value) => value.re === 0 && value.im === 0)).toBe(true);
  });

  it("builds deterministic normal convolution matrices over harmonic differences", () => {
    const diagnostic = analyzeRectangularNormalVector2D({
      id: "normal-vector-matrix",
      label: "Normal vector matrix",
      fillFactorX: 0.5,
      fillFactorY: 0.5,
      harmonicCountX: 3,
      harmonicCountY: 3
    });
    const row = diagnostic.lattice.harmonics.find((harmonic) => harmonic.mx === 1 && harmonic.my === 0)!;
    const col = diagnostic.lattice.harmonics.find((harmonic) => harmonic.mx === 0 && harmonic.my === 0)!;
    const coefficient = diagnostic.coefficients.find((item) => item.mx === 1 && item.my === 0)!;

    expect(diagnostic.matrices.normalXConvolution[row.index]![col.index]!.im).toBeCloseTo(coefficient.nx.im, 12);
    expect(analyzeRectangularNormalVector2D({
      id: "normal-vector-matrix",
      label: "Normal vector matrix",
      fillFactorX: 0.5,
      fillFactorY: 0.5,
      harmonicCountX: 3,
      harmonicCountY: 3
    }).resultHash).toBe(diagnostic.resultHash);
  });
});
