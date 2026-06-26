import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import {
  runVectorRcwa2dEigensystemHarmonicConvergence,
  runVectorRcwa2dLiEigensystemHarmonicConvergence
} from "./vectorRcwa2dEigensystemConvergence";

describe("2D vector RCWA eigensystem harmonic convergence", () => {
  it("emits passing homogeneous direct P/Q eigensystem convergence evidence", () => {
    const convergence = runVectorRcwa2dEigensystemHarmonicConvergence({
      id: "vector-2d-eigensystem-convergence",
      label: "Vector 2D eigensystem convergence",
      harmonicCounts: [1, 3],
      trackedModeCount: 2,
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-eigensystem-convergence-base",
        label: "Vector 2D eigensystem convergence base",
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
        eigensolverTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dEigensystemHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("direct-pq");
    expect(convergence.harmonicCounts).toEqual([1, 3]);
    expect(convergence.trackedModeCount).toBe(2);
    expect(convergence.runs.every((run) => run.assemblyKind === "homogeneous")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.maxEigenResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => run.maxPqQpEigenvalueMatchingResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => (run.maxExpectedEigenvalueMatchingResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "vector-2d-eigensystem-eigenpair-residual")?.maxDelta).toBeLessThan(1e-8);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-eigensystem-pq-qp-spectrum-matching-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-eigensystem-companion-qr-off-diagonal-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-eigensystem-homogeneous-eigenspectrum-matching-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-eigensystem-tracked-kz-real-0");
  });

  it("emits passing homogeneous Li P/Q eigensystem convergence evidence", () => {
    const convergence = runVectorRcwa2dLiEigensystemHarmonicConvergence({
      id: "vector-2d-li-eigensystem-convergence",
      label: "Vector 2D Li eigensystem convergence",
      harmonicCounts: [1, 3],
      trackedModeCount: 2,
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-li-eigensystem-convergence-base",
        label: "Vector 2D Li eigensystem convergence base",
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
        eigensolverTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dLiEigensystemHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("li-pq");
    expect(convergence.runs.every((run) => run.assemblyKind === "homogeneous")).toBe(true);
    expect(convergence.runs.every((run) => (run.liOperatorDirectResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => run.maxPqQpEigenvalueMatchingResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => (run.maxExpectedEigenvalueMatchingResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "vector-2d-li-eigensystem-eigenpair-residual")?.maxDelta).toBeLessThan(1e-8);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-eigensystem-pq-qp-spectrum-matching-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-eigensystem-companion-qr-off-diagonal-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-eigensystem-homogeneous-eigenspectrum-matching-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-eigensystem-direct-operator-residual");
  });

  it("keeps patterned eigensystem convergence diagnostic-only", () => {
    const convergence = runVectorRcwa2dEigensystemHarmonicConvergence({
      id: "vector-2d-eigensystem-convergence-patterned",
      label: "Vector 2D eigensystem convergence patterned",
      harmonicCounts: [1, 3],
      trackedModeCount: 2,
      tolerance: 10,
      spec: {
        id: "vector-2d-eigensystem-convergence-patterned-base",
        label: "Vector 2D eigensystem convergence patterned base",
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
      }
    });

    expect(convergence.status).toBe("warning");
    expect(convergence.runs.every((run) => run.assemblyKind === "patterned-or-truncated")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 1)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxEigenResidual))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxPqQpEigenvalueMatchingResidual))).toBe(true);
    expect(convergence.report.warnings.join(" ")).toContain("diagnostic-only");
    expect(convergence.limitations.join(" ")).toContain("Patterned direct eigensystem convergence remains diagnostic-only");
  });

  it("rejects empty harmonic sweeps", () => {
    expect(() => runVectorRcwa2dEigensystemHarmonicConvergence({
      id: "vector-2d-eigensystem-convergence-empty",
      label: "Vector 2D eigensystem convergence empty",
      harmonicCounts: [],
      spec: {
        id: "vector-2d-eigensystem-convergence-empty-base",
        label: "Vector 2D eigensystem convergence empty base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0,
        phiRad: 0,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.bk7,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1
      }
    })).toThrow("at least one harmonic count");
  });
});
