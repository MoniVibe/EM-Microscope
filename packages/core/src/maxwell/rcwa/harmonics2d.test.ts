import { describe, expect, it } from "vitest";
import { createRectangularHarmonicLattice2D, isPropagatingKz2D, normalizedKz2D, normalizedTransverseWavevectors2D } from "./harmonics2d";

describe("2D RCWA harmonic lattice", () => {
  it("creates row-major odd rectangular harmonic grids with a stable zero-order index", () => {
    const lattice = createRectangularHarmonicLattice2D({ countX: 4, countY: 3 });

    expect(lattice.countX).toBe(5);
    expect(lattice.countY).toBe(3);
    expect(lattice.count).toBe(15);
    expect(lattice.ordersX).toEqual([-2, -1, 0, 1, 2]);
    expect(lattice.ordersY).toEqual([-1, 0, 1]);
    expect(lattice.harmonics[0]).toEqual({ mx: -2, my: -1, index: 0 });
    expect(lattice.harmonics[lattice.zeroOrderIndex]).toEqual({ mx: 0, my: 0, index: 7 });
  });

  it("computes normalized transverse wavevectors for oblique conical incidence", () => {
    const lattice = createRectangularHarmonicLattice2D({ countX: 3, countY: 3 });
    const vectors = normalizedTransverseWavevectors2D({
      lattice,
      wavelengthM: 500e-9,
      periodXM: 1e-6,
      periodYM: 2e-6,
      incidentIndex: 1.5,
      thetaRad: Math.asin(0.2),
      phiRad: Math.PI / 2
    });

    const zero = vectors[lattice.zeroOrderIndex]!;
    expect(zero.normalizedKx).toBeCloseTo(0, 12);
    expect(zero.normalizedKy).toBeCloseTo(0.3, 12);
    expect(vectors.find((item) => item.mx === 1 && item.my === -1)?.normalizedKx).toBeCloseTo(0.5, 12);
    expect(vectors.find((item) => item.mx === 1 && item.my === -1)?.normalizedKy).toBeCloseTo(0.05, 12);
  });

  it("computes propagating and evanescent 2D kz values with the outgoing branch", () => {
    expect(normalizedKz2D(1, 0.3, 0.4).re).toBeCloseTo(Math.sqrt(0.75), 12);
    const evanescent = normalizedKz2D(1, 1.2, 0.4);
    expect(evanescent.re).toBeCloseTo(0, 12);
    expect(evanescent.im).toBeGreaterThan(0);
    expect(isPropagatingKz2D(normalizedKz2D(1, 0.3, 0.4))).toBe(true);
    expect(isPropagatingKz2D(evanescent)).toBe(false);
  });
});
