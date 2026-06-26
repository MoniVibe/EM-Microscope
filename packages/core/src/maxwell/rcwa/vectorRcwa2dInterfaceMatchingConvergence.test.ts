import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import {
  runVectorRcwa2dBiorthogonalInterfaceMatchingHarmonicConvergence,
  runVectorRcwa2dInterfaceMatchingHarmonicConvergence,
  runVectorRcwa2dLiBiorthogonalInterfaceMatchingHarmonicConvergence
} from "./vectorRcwa2dInterfaceMatchingConvergence";

const homogeneousSide = {
  id: "vector-2d-interface-convergence-side",
  label: "Vector 2D interface convergence side",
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
  thicknessM: 0,
  tolerance: 1e-10,
  admittanceTolerance: 1e-10,
  liOperatorTolerance: 1e-10
};

describe("2D vector RCWA interface matching harmonic convergence", () => {
  it("emits passing homogeneous direct interface convergence evidence", () => {
    const convergence = runVectorRcwa2dInterfaceMatchingHarmonicConvergence({
      id: "vector-2d-interface-matching-convergence",
      label: "Vector 2D interface matching convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-interface-matching-convergence-base",
        label: "Vector 2D interface matching convergence base",
        left: homogeneousSide,
        right: homogeneousSide,
        tolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dInterfaceMatchingHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("direct");
    expect(convergence.runs.every((run) => run.assemblyKind === "homogeneous-self-interface")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.maxEquationResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxSystemConditionNumber))).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-interface-matching-max-system-condition-excess");
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "vector-2d-interface-matching-zero-order-x-s21-magnitude")?.maxDelta).toBeLessThan(1e-8);
  });

  it("emits passing homogeneous biorthogonal interface convergence evidence", () => {
    const convergence = runVectorRcwa2dBiorthogonalInterfaceMatchingHarmonicConvergence({
      id: "vector-2d-biorthogonal-interface-matching-convergence",
      label: "Vector 2D biorthogonal interface matching convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-biorthogonal-interface-matching-convergence-base",
        label: "Vector 2D biorthogonal interface matching convergence base",
        left: homogeneousSide,
        right: homogeneousSide,
        biorthogonalInterfaceTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dBiorthogonalInterfaceMatchingHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("biorthogonal");
    expect(convergence.runs.every((run) => run.assemblyKind === "homogeneous-self-interface")).toBe(true);
    expect(convergence.runs.every((run) => (run.directReferenceResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxSystemConditionNumber))).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-biorthogonal-interface-matching-direct-reference-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-biorthogonal-interface-matching-left-projected-system-condition-excess");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-biorthogonal-interface-matching-right-projected-system-condition-excess");
  });

  it("emits passing homogeneous Li biorthogonal interface convergence evidence", () => {
    const convergence = runVectorRcwa2dLiBiorthogonalInterfaceMatchingHarmonicConvergence({
      id: "vector-2d-li-biorthogonal-interface-matching-convergence",
      label: "Vector 2D Li biorthogonal interface matching convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-li-biorthogonal-interface-matching-convergence-base",
        label: "Vector 2D Li biorthogonal interface matching convergence base",
        left: homogeneousSide,
        right: homogeneousSide,
        biorthogonalInterfaceTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dLiBiorthogonalInterfaceMatchingHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("li-biorthogonal");
    expect(convergence.runs.every((run) => run.assemblyKind === "homogeneous-self-interface")).toBe(true);
    expect(convergence.runs.every((run) => (run.directReferenceResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxSystemConditionNumber))).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-biorthogonal-interface-matching-direct-reference-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-biorthogonal-interface-matching-left-projected-system-condition-excess");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-biorthogonal-interface-matching-right-projected-system-condition-excess");
  });

  it("keeps patterned interface matching convergence diagnostic-only", () => {
    const patterned = {
      ...homogeneousSide,
      id: "vector-2d-interface-matching-convergence-patterned-side",
      label: "Vector 2D interface matching convergence patterned side",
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
    const convergence = runVectorRcwa2dInterfaceMatchingHarmonicConvergence({
      id: "vector-2d-interface-matching-convergence-patterned",
      label: "Vector 2D interface matching convergence patterned",
      harmonicCounts: [1, 3],
      tolerance: 1e6,
      spec: {
        id: "vector-2d-interface-matching-convergence-patterned-base",
        label: "Vector 2D interface matching convergence patterned base",
        left: patterned,
        right: patterned,
        tolerance: 1e-6
      }
    });

    expect(convergence.status).toBe("warning");
    expect(convergence.runs.every((run) => run.assemblyKind === "patterned-or-truncated-interface")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 1)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxScatteringMagnitude))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxSystemConditionNumber))).toBe(true);
    expect(convergence.report.warnings.join(" ")).toContain("diagnostic-only");
    expect(convergence.limitations.join(" ")).toContain("Patterned direct interface convergence remains diagnostic-only");
  }, 10000);

  it("rejects empty harmonic sweeps", () => {
    expect(() => runVectorRcwa2dInterfaceMatchingHarmonicConvergence({
      id: "vector-2d-interface-matching-convergence-empty",
      label: "Vector 2D interface matching convergence empty",
      harmonicCounts: [],
      spec: {
        id: "vector-2d-interface-matching-convergence-empty-base",
        label: "Vector 2D interface matching convergence empty base",
        left: homogeneousSide,
        right: homogeneousSide
      }
    })).toThrow("at least one harmonic count");
  });
});
