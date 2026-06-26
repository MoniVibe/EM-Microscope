import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import {
  diagnoseHomogeneousVectorRcwa2dEigensystem,
  diagnoseVectorRcwa2dOperatorEigensystem
} from "./vectorRcwa2dEigensystem";

describe("2D vector RCWA eigensystem diagnostic", () => {
  it("verifies homogeneous operator eigenpairs against the analytic spectrum", () => {
    const diagnostic = diagnoseHomogeneousVectorRcwa2dEigensystem({
      id: "vector-2d-eigensystem-homogeneous",
      label: "Vector 2D eigensystem homogeneous",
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
      tolerance: 1e-10,
      eigensolverTolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dEigensystemDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.method).toBe("complex-shifted-qr-on-pq-operator");
    expect(diagnostic.assemblyKind).toBe("homogeneous");
    expect(diagnostic.homogeneousMaterialId).toBe(l4MaterialSamples.bk7.id);
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.modes).toHaveLength(18);
    expect(diagnostic.companionEigensolver?.offDiagonalNorm).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxEigenResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxPqQpEigenvalueMatchingResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxExpectedEigenvalueResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.operatorHomogeneousResidual).toBeLessThan(1e-10);
    expect(diagnostic.blockedUntil).toContain("RCWA-200-patterned-vector-eigensystem");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned 2D vector eigensolving still requires");
  });

  it("keeps nontrivial patterned eigensolving behind an explicit blocker", () => {
    expect(() => diagnoseHomogeneousVectorRcwa2dEigensystem({
      id: "vector-2d-eigensystem-patterned",
      label: "Vector 2D eigensystem patterned",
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
      fillFactorX: 0.4,
      fillFactorY: 0.6
    })).toThrow("requires a homogeneous");
  });

  it("computes patterned operator eigenpair diagnostics without claiming a production layer solve", () => {
    const diagnostic = diagnoseVectorRcwa2dOperatorEigensystem({
      id: "vector-2d-eigensystem-patterned",
      label: "Vector 2D eigensystem patterned",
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
    expect(diagnostic.homogeneousMaterialId).toBeNull();
    expect(diagnostic.modes).toHaveLength(18);
    expect(diagnostic.residuals.maxExpectedEigenvalueResidual).toBeNull();
    expect(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual).toBeNull();
    expect(diagnostic.residuals.operatorHomogeneousResidual).toBeNull();
    expect(Number.isFinite(diagnostic.residuals.maxEigenResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxPqQpEigenvalueMatchingResidual)).toBe(true);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-220-2d-layer-smatrix");
  });
});
