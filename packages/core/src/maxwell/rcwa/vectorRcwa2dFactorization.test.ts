import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { analyzeVectorRcwa2dFactorization } from "./vectorRcwa2dFactorization";

describe("2D vector RCWA factorization diagnostics", () => {
  it("passes the homogeneous planar limit with exact convolution inverse closure", () => {
    const diagnostic = analyzeVectorRcwa2dFactorization({
      id: "factorization-homogeneous",
      label: "Factorization homogeneous",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.12,
      phiRad: 0.35,
      harmonicCountX: 3,
      harmonicCountY: 3,
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 1,
      fillFactorY: 1,
      tolerance: 1e-12
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dFactorizationDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.residuals.epsilonTimesInverseResidual).toBeLessThan(1e-12);
    expect(diagnostic.residuals.inverseTimesEpsilonResidual).toBeLessThan(1e-12);
    expect(diagnostic.residuals.kxEpsilonCommutatorResidual).toBeLessThan(1e-12);
    expect(diagnostic.residuals.kyInverseEpsilonCommutatorResidual).toBeLessThan(1e-12);
  });

  it("reports truncation and transverse coupling diagnostics for patterned inclusions", () => {
    const diagnostic = analyzeVectorRcwa2dFactorization({
      id: "factorization-patterned",
      label: "Factorization patterned",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.12,
      phiRad: 0.35,
      harmonicCountX: 5,
      harmonicCountY: 5,
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      tolerance: 1e-12
    });

    expect(diagnostic.status).toBe("warning");
    expect(diagnostic.residuals.epsilonTimesInverseResidual).toBeGreaterThan(1e-6);
    expect(diagnostic.residuals.inverseTimesEpsilonResidual).toBeGreaterThan(1e-6);
    expect(diagnostic.residuals.kxEpsilonCommutatorResidual).toBeGreaterThan(0);
    expect(diagnostic.residuals.kyEpsilonCommutatorResidual).toBeGreaterThan(0);
    expect(diagnostic.warnings.join(" ")).toContain("Truncated epsilon/inverse-epsilon product residual");
    expect(diagnostic.limitations.join(" ")).toContain("Normal-vector Li factorization");
  });

  it("preserves deterministic hashing for the same diagnostic input", () => {
    const input = {
      id: "factorization-hash",
      label: "Factorization hash",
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
      fillFactorX: 0.5,
      fillFactorY: 0.5
    };

    expect(analyzeVectorRcwa2dFactorization(input).resultHash).toBe(analyzeVectorRcwa2dFactorization(input).resultHash);
  });
});
