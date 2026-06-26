import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import {
  runVectorRcwa2dBiorthogonalModeTrackingHarmonicConvergence,
  runVectorRcwa2dLiBiorthogonalModeTrackingHarmonicConvergence,
  runVectorRcwa2dModeTrackingHarmonicConvergence
} from "./vectorRcwa2dModeTrackingConvergence";

const homogeneousLayer = {
  id: "vector-2d-mode-tracking-convergence-homogeneous",
  label: "Vector 2D mode tracking convergence homogeneous",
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
  admittanceTolerance: 1e-10,
  liOperatorTolerance: 1e-10
};

const heavyModeTrackingConvergenceTestTimeoutMs = 30000;

describe("2D vector RCWA mode tracking harmonic convergence", () => {
  it("emits passing homogeneous direct mode-tracking convergence evidence", () => {
    const convergence = runVectorRcwa2dModeTrackingHarmonicConvergence({
      id: "vector-2d-mode-tracking-convergence",
      label: "Vector 2D mode tracking convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-mode-tracking-convergence-base",
        label: "Vector 2D mode tracking convergence base",
        reference: homogeneousLayer,
        candidate: homogeneousLayer,
        trackingTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dModeTrackingHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("direct");
    expect(convergence.runs.every((run) => run.trackingKind === "homogeneous-self-tracking")).toBe(true);
    expect(convergence.runs.every((run) => run.permutationResidual === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.maxOverlapDeficit < 1e-8)).toBe(true);
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "vector-2d-mode-tracking-max-overlap-deficit")?.maxDelta).toBeLessThan(1e-8);
  });

  it("emits passing homogeneous biorthogonal mode-tracking convergence evidence", () => {
    const convergence = runVectorRcwa2dBiorthogonalModeTrackingHarmonicConvergence({
      id: "vector-2d-biorthogonal-mode-tracking-convergence",
      label: "Vector 2D biorthogonal mode tracking convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-biorthogonal-mode-tracking-convergence-base",
        label: "Vector 2D biorthogonal mode tracking convergence base",
        reference: homogeneousLayer,
        candidate: homogeneousLayer,
        biorthogonalTrackingTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dBiorthogonalModeTrackingHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("biorthogonal");
    expect(convergence.runs.every((run) => run.trackingKind === "homogeneous-self-tracking")).toBe(true);
    expect(convergence.runs.every((run) => (run.maxSelfOverlapIdentityResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-biorthogonal-mode-tracking-max-self-overlap-identity-residual");
  });

  it("emits passing homogeneous Li biorthogonal mode-tracking convergence evidence", () => {
    const convergence = runVectorRcwa2dLiBiorthogonalModeTrackingHarmonicConvergence({
      id: "vector-2d-li-biorthogonal-mode-tracking-convergence",
      label: "Vector 2D Li biorthogonal mode tracking convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-li-biorthogonal-mode-tracking-convergence-base",
        label: "Vector 2D Li biorthogonal mode tracking convergence base",
        reference: homogeneousLayer,
        candidate: homogeneousLayer,
        biorthogonalTrackingTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dLiBiorthogonalModeTrackingHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("li-biorthogonal");
    expect(convergence.runs.every((run) => run.trackingKind === "homogeneous-self-tracking")).toBe(true);
    expect(convergence.runs.every((run) => (run.maxSelfOverlapIdentityResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-biorthogonal-mode-tracking-max-self-overlap-identity-residual");
  });

  it("keeps patterned mode-tracking convergence diagnostic-only", () => {
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-mode-tracking-convergence-patterned",
      label: "Vector 2D mode tracking convergence patterned",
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
    const convergence = runVectorRcwa2dModeTrackingHarmonicConvergence({
      id: "vector-2d-mode-tracking-convergence-patterned",
      label: "Vector 2D mode tracking convergence patterned",
      harmonicCounts: [1, 3],
      tolerance: 1e6,
      spec: {
        id: "vector-2d-mode-tracking-convergence-patterned-base",
        label: "Vector 2D mode tracking convergence patterned base",
        reference: patterned,
        candidate: patterned,
        trackingTolerance: 1e-6
      }
    });

    expect(convergence.status).toBe("warning");
    expect(convergence.runs.every((run) => run.trackingKind === "patterned-or-truncated-tracking")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 1)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.minOverlapMagnitude))).toBe(true);
    expect(convergence.report.warnings.join(" ")).toContain("diagnostic-only");
    expect(convergence.limitations.join(" ")).toContain("Patterned direct mode-tracking convergence remains diagnostic-only");
  }, heavyModeTrackingConvergenceTestTimeoutMs);

  it("rejects empty harmonic sweeps", () => {
    expect(() => runVectorRcwa2dModeTrackingHarmonicConvergence({
      id: "vector-2d-mode-tracking-convergence-empty",
      label: "Vector 2D mode tracking convergence empty",
      harmonicCounts: [],
      spec: {
        id: "vector-2d-mode-tracking-convergence-empty-base",
        label: "Vector 2D mode tracking convergence empty base",
        reference: homogeneousLayer,
        candidate: homogeneousLayer
      }
    })).toThrow("at least one harmonic count");
  });
});
