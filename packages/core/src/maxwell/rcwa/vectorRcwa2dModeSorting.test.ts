import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dModeSorting } from "./vectorRcwa2dModeSorting";

const homogeneousLayer = {
  id: "vector-2d-mode-sorting-homogeneous",
  label: "Vector 2D mode sorting homogeneous",
  wavelengthM: 550e-9,
  periodXM: 1.1e-6,
  periodYM: 900e-9,
  thetaRad: 0.12,
  phiRad: 0.35,
  harmonicCountX: 3,
  harmonicCountY: 3,
  superstrate: l4MaterialSamples.air,
  inclusionMaterial: l4MaterialSamples.bk7,
  backgroundMaterial: l4MaterialSamples.air,
  fillFactorX: 1,
  fillFactorY: 1,
  thicknessM: 120e-9,
  tolerance: 1e-10,
  admittanceTolerance: 1e-10
};

describe("2D vector RCWA mode sorting diagnostic", () => {
  it("sorts homogeneous modes as a complete two-per-harmonic permutation", () => {
    const diagnostic = diagnoseVectorRcwa2dModeSorting(homogeneousLayer);

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dModeSortingDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.sortedModeIndices).toHaveLength(18);
    expect(new Set(diagnostic.sortedModeIndices).size).toBe(18);
    expect(diagnostic.harmonicModeCounts.every((count) => count === 2)).toBe(true);
    expect(diagnostic.residuals.sortedPermutationResidual).toBe(0);
    expect(diagnostic.residuals.homogeneousTwoModesPerHarmonicResidual).toBe(0);
    expect(diagnostic.residuals.maxModeEigenResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxExpectedEigenvalueResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.propagatingPowerModeCount).toBeGreaterThan(0);
    expect(diagnostic.sortedModes[0]?.class).toBe("propagating-power");
  });

  it("keeps patterned mode sorting diagnostic-only", () => {
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-mode-sorting-patterned",
      label: "Vector 2D mode sorting patterned",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const diagnostic = diagnoseVectorRcwa2dModeSorting(patterned);

    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated");
    expect(diagnostic.sortedModeIndices).toHaveLength(2);
    expect(diagnostic.residuals.sortedPermutationResidual).toBe(0);
    expect(diagnostic.residuals.maxExpectedEigenvalueResidual).toBeNull();
    expect(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual).toBeNull();
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-240-patterned-order-fields");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned sorting remains diagnostic-only");
  });
});
