import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { l4MaterialSamples } from "../materials";
import {
  runVectorRcwa2dLiSourceProjectionHarmonicConvergence,
  runVectorRcwa2dSourceProjectionHarmonicConvergence
} from "./vectorRcwa2dSourceProjectionConvergence";

const homogeneousLayer = {
  id: "vector-2d-source-projection-convergence-homogeneous",
  label: "Vector 2D source projection convergence homogeneous",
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
  thicknessM: 80e-9,
  tolerance: 1e-10,
  admittanceTolerance: 1e-10,
  liFactorizationTolerance: 1e-10,
  liOperatorTolerance: 1e-10
};

const incidentJones = {
  s: complex(0.8, 0.1),
  p: complex(0.25, -0.2)
};

describe("2D vector RCWA source-projection harmonic convergence", () => {
  it("emits passing homogeneous direct source-projection convergence evidence", () => {
    const convergence = runVectorRcwa2dSourceProjectionHarmonicConvergence({
      id: "vector-2d-source-projection-convergence",
      label: "Vector 2D source projection convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        ...homogeneousLayer,
        id: "vector-2d-source-projection-convergence-base",
        label: "Vector 2D source projection convergence base",
        incidentJones,
        sourceProjectionTolerance: 1e-9
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dSourceProjectionHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("direct");
    expect(convergence.runs.every((run) => run.assemblyKind === "homogeneous")).toBe(true);
    expect(convergence.runs.every((run) => run.electricProjectionResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 0)).toBe(true);
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "vector-2d-source-projection-incident-power-flux")?.maxDelta).toBeLessThan(1e-8);
  });

  it("emits passing homogeneous Li source-projection convergence evidence", () => {
    const convergence = runVectorRcwa2dLiSourceProjectionHarmonicConvergence({
      id: "vector-2d-li-source-projection-convergence",
      label: "Vector 2D Li source projection convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        ...homogeneousLayer,
        id: "vector-2d-li-source-projection-convergence-base",
        label: "Vector 2D Li source projection convergence base",
        incidentJones,
        sourceProjectionTolerance: 1e-9
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dLiSourceProjectionHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("li");
    expect(convergence.runs.every((run) => run.assemblyKind === "homogeneous")).toBe(true);
    expect(convergence.runs.every((run) => run.combinedBoundaryProjectionResidual < 1e-8)).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-source-projection-combined-boundary-projection-residual");
  });

  it("keeps patterned source-projection convergence diagnostic-only", () => {
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-source-projection-convergence-patterned-layer",
      label: "Vector 2D source projection convergence patterned layer",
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
    const convergence = runVectorRcwa2dSourceProjectionHarmonicConvergence({
      id: "vector-2d-source-projection-convergence-patterned",
      label: "Vector 2D source projection convergence patterned",
      harmonicCounts: [1, 3],
      tolerance: 1e6,
      spec: {
        ...patterned,
        incidentJones,
        sourceProjectionTolerance: 1e-6
      }
    });

    expect(convergence.status).toBe("warning");
    expect(convergence.runs.every((run) => run.assemblyKind === "patterned-or-truncated")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 1)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.incidentPowerFlux))).toBe(true);
    expect(convergence.report.warnings.join(" ")).toContain("diagnostic-only");
    expect(convergence.limitations.join(" ")).toContain("Patterned direct source-projection convergence remains diagnostic-only");
  });

  it("rejects empty harmonic sweeps", () => {
    expect(() => runVectorRcwa2dSourceProjectionHarmonicConvergence({
      id: "vector-2d-source-projection-convergence-empty",
      label: "Vector 2D source projection convergence empty",
      harmonicCounts: [],
      spec: {
        ...homogeneousLayer,
        incidentJones
      }
    })).toThrow("at least one harmonic count");
  });
});
