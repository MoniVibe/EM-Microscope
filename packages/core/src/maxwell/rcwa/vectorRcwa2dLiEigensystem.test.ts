import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import {
  diagnoseHomogeneousVectorRcwa2dLiEigensystem,
  diagnoseVectorRcwa2dLiEigensystem
} from "./vectorRcwa2dLiEigensystem";

describe("2D vector RCWA Li-factorized eigensystem diagnostic", () => {
  it("verifies homogeneous Li operator eigenpairs against the analytic spectrum", () => {
    const diagnostic = diagnoseHomogeneousVectorRcwa2dLiEigensystem({
      id: "vector-2d-li-eigensystem-homogeneous",
      label: "Vector 2D Li eigensystem homogeneous",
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
      liOperatorTolerance: 1e-10,
      eigensolverTolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dLiEigensystemDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.method).toBe("complex-shifted-qr-on-li-pq-operator");
    expect(diagnostic.assemblyKind).toBe("homogeneous");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.modes).toHaveLength(18);
    expect(diagnostic.companionEigensolver?.offDiagonalNorm).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxEigenResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxPqQpEigenvalueMatchingResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxExpectedEigenvalueResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.liOperatorHomogeneousResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.liOperatorDirectResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
    expect(diagnostic.blockedUntil).toContain("RCWA-237-li-factorized-mode-tracking");
    expect(diagnostic.limitations.join(" ")).toContain("Li eigenspectrum");
  });

  it("keeps nontrivial patterned Li eigensolving behind an explicit homogeneous guard", () => {
    expect(() => diagnoseHomogeneousVectorRcwa2dLiEigensystem({
      id: "vector-2d-li-eigensystem-patterned-guard",
      label: "Vector 2D Li eigensystem patterned guard",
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
      fillFactorX: 0.4,
      fillFactorY: 0.6
    })).toThrow("requires a homogeneous");
  });

  it("computes patterned Li operator eigenpair diagnostics without claiming a production layer solve", () => {
    const diagnostic = diagnoseVectorRcwa2dLiEigensystem({
      id: "vector-2d-li-eigensystem-patterned",
      label: "Vector 2D Li eigensystem patterned",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.08,
      phiRad: 0.3,
      harmonicCountX: 3,
      harmonicCountY: 3,
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      eigensolverTolerance: 1e-8,
      maxIterations: 1000
    });

    expect(diagnostic.status).toBe("warning");
    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated");
    expect(diagnostic.modes).toHaveLength(18);
    expect(diagnostic.residuals.maxExpectedEigenvalueResidual).toBeNull();
    expect(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual).toBeNull();
    expect(diagnostic.residuals.liOperatorHomogeneousResidual).toBeNull();
    expect(Number.isFinite(diagnostic.residuals.maxEigenResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxPqQpEigenvalueMatchingResidual)).toBe(true);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-240-patterned-order-fields");
  });
});
