import { describe, expect, it } from "vitest";
import { l4MaterialSamples, relativePermittivityFromIndex } from "../materials";
import { buildVectorRcwa2dFoundation } from "./vectorRcwa2dFoundation";

describe("2D vector RCWA foundation", () => {
  it("assembles harmonic, transverse-wavevector, and convolution matrix contracts", () => {
    const foundation = buildVectorRcwa2dFoundation({
      id: "vector-2d-foundation",
      label: "Vector 2D foundation",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.1,
      phiRad: 0.25,
      harmonicCountX: 3,
      harmonicCountY: 5,
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6
    });

    expect(foundation.schema).toBe("emmicro.maxwell.rcwa.vector2dFoundation.v1");
    expect(foundation.status).toBe("foundation-ready");
    expect(foundation.scalarMatrixSize).toBe(15);
    expect(foundation.vectorBlockSize).toBe(30);
    expect(foundation.matrices.normalizedKxDiagonal).toHaveLength(15);
    expect(foundation.matrices.normalizedKyDiagonal).toHaveLength(15);
    expect(foundation.matrices.epsilonConvolution).toHaveLength(15);
    expect(foundation.blockedUntil).toContain("RCWA-200-vector-eigensystem");
    expect(foundation.limitations.join(" ")).toContain("does not solve the 2D Maxwell eigenproblem");
  });

  it("preserves the planar homogeneous limit as a diagonal convolution matrix", () => {
    const foundation = buildVectorRcwa2dFoundation({
      id: "vector-2d-planar",
      label: "Vector 2D planar",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0,
      phiRad: 0,
      harmonicCountX: 3,
      harmonicCountY: 3,
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 1,
      fillFactorY: 1
    });
    const epsilon = relativePermittivityFromIndex(l4MaterialSamples.sio2.refractiveIndex);

    for (let row = 0; row < foundation.scalarMatrixSize; row += 1) {
      for (let col = 0; col < foundation.scalarMatrixSize; col += 1) {
        const value = foundation.matrices.epsilonConvolution[row]![col]!;
        if (row === col) expect(value.re).toBeCloseTo(epsilon.re, 12);
        else expect(Math.hypot(value.re, value.im)).toBeLessThan(1e-12);
      }
    }
  });
});
