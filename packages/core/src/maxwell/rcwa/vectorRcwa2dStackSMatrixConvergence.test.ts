import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import {
  runVectorRcwa2dBiorthogonalStackSMatrixHarmonicConvergence,
  runVectorRcwa2dLiBiorthogonalStackSMatrixHarmonicConvergence,
  runVectorRcwa2dStackSMatrixHarmonicConvergence
} from "./vectorRcwa2dStackSMatrixConvergence";

const homogeneousExterior = {
  id: "vector-2d-stack-convergence-exterior",
  label: "Vector 2D stack convergence exterior",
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

const firstLayer = {
  ...homogeneousExterior,
  id: "vector-2d-stack-convergence-layer-a",
  label: "Vector 2D stack convergence layer A",
  thicknessM: 80e-9
};

const secondLayer = {
  ...homogeneousExterior,
  id: "vector-2d-stack-convergence-layer-b",
  label: "Vector 2D stack convergence layer B",
  thicknessM: 40e-9
};

describe("2D vector RCWA stack S-matrix harmonic convergence", () => {
  it("emits passing homogeneous direct stack S-matrix convergence evidence", () => {
    const convergence = runVectorRcwa2dStackSMatrixHarmonicConvergence({
      id: "vector-2d-stack-smatrix-convergence",
      label: "Vector 2D stack S-matrix convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-stack-smatrix-convergence-base",
        label: "Vector 2D stack S-matrix convergence base",
        leftExterior: homogeneousExterior,
        layers: [firstLayer, secondLayer],
        rightExterior: homogeneousExterior,
        tolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dStackSMatrixHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("direct");
    expect(convergence.runs.every((run) => run.stackKind === "homogeneous-self-stack")).toBe(true);
    expect(convergence.runs.every((run) => run.layerCount === 2)).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.maxInterfaceResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => run.maxModeSortingPermutationResidual === 0)).toBe(true);
    expect(convergence.runs.every((run) => (run.maxModeSortingEigenResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxInterfaceSystemConditionNumber))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxRedhefferDenominatorConditionNumber))).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-stack-smatrix-max-interface-condition-excess");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-stack-smatrix-mode-sorting-permutation-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-stack-smatrix-mode-sorting-eigen-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-stack-smatrix-redheffer-denominator-condition-excess");
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "vector-2d-stack-smatrix-zero-order-x-s21-magnitude")?.maxDelta).toBeLessThan(1e-8);
  });

  it("emits passing homogeneous biorthogonal stack S-matrix convergence evidence", () => {
    const convergence = runVectorRcwa2dBiorthogonalStackSMatrixHarmonicConvergence({
      id: "vector-2d-biorthogonal-stack-smatrix-convergence",
      label: "Vector 2D biorthogonal stack S-matrix convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-biorthogonal-stack-smatrix-convergence-base",
        label: "Vector 2D biorthogonal stack S-matrix convergence base",
        leftExterior: homogeneousExterior,
        layers: [firstLayer, secondLayer],
        rightExterior: homogeneousExterior,
        biorthogonalStackTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dBiorthogonalStackSMatrixHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("biorthogonal");
    expect(convergence.runs.every((run) => run.stackKind === "homogeneous-self-stack")).toBe(true);
    expect(convergence.runs.every((run) => (run.directAgreementResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxInterfaceSystemConditionNumber))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxRedhefferDenominatorConditionNumber))).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-biorthogonal-stack-smatrix-direct-agreement-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-biorthogonal-stack-smatrix-projected-interface-condition-excess");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-biorthogonal-stack-smatrix-redheffer-denominator-condition-excess");
  });

  it("emits passing homogeneous Li biorthogonal stack S-matrix convergence evidence", () => {
    const convergence = runVectorRcwa2dLiBiorthogonalStackSMatrixHarmonicConvergence({
      id: "vector-2d-li-biorthogonal-stack-smatrix-convergence",
      label: "Vector 2D Li biorthogonal stack S-matrix convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-li-biorthogonal-stack-smatrix-convergence-base",
        label: "Vector 2D Li biorthogonal stack S-matrix convergence base",
        leftExterior: homogeneousExterior,
        layers: [firstLayer, secondLayer],
        rightExterior: homogeneousExterior,
        liBiorthogonalStackTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dLiBiorthogonalStackSMatrixHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("li-biorthogonal");
    expect(convergence.runs.every((run) => run.stackKind === "homogeneous-self-stack")).toBe(true);
    expect(convergence.runs.every((run) => (run.directAgreementResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxInterfaceSystemConditionNumber))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxRedhefferDenominatorConditionNumber))).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-biorthogonal-stack-smatrix-direct-agreement-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-biorthogonal-stack-smatrix-projected-interface-condition-excess");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-biorthogonal-stack-smatrix-redheffer-denominator-condition-excess");
  });

  it("keeps patterned stack S-matrix convergence diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...firstLayer,
      id: "vector-2d-stack-smatrix-convergence-patterned-layer",
      label: "Vector 2D stack S-matrix convergence patterned layer",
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
    const convergence = runVectorRcwa2dStackSMatrixHarmonicConvergence({
      id: "vector-2d-stack-smatrix-convergence-patterned",
      label: "Vector 2D stack S-matrix convergence patterned",
      harmonicCounts: [1, 3],
      tolerance: 1e6,
      spec: {
        id: "vector-2d-stack-smatrix-convergence-patterned-base",
        label: "Vector 2D stack S-matrix convergence patterned base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior,
        tolerance: 1e-6
      }
    });

    expect(convergence.status).toBe("warning");
    expect(convergence.runs.every((run) => run.stackKind === "patterned-or-truncated-stack")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 1)).toBe(true);
    expect(convergence.runs.every((run) => run.maxModeSortingPermutationResidual === 0)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxModeSortingEigenResidual))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxScatteringMagnitude))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxInterfaceSystemConditionNumber))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxRedhefferDenominatorConditionNumber))).toBe(true);
    expect(convergence.report.warnings.join(" ")).toContain("diagnostic-only");
    expect(convergence.report.warnings.join(" ")).toContain("uses mode-sorting diagnostics");
    expect(convergence.limitations.join(" ")).toContain("validate the sorted patterned stack cascade");
  }, 10000);

  it("rejects empty harmonic sweeps", () => {
    expect(() => runVectorRcwa2dStackSMatrixHarmonicConvergence({
      id: "vector-2d-stack-smatrix-convergence-empty",
      label: "Vector 2D stack S-matrix convergence empty",
      harmonicCounts: [],
      spec: {
        id: "vector-2d-stack-smatrix-convergence-empty-base",
        label: "Vector 2D stack S-matrix convergence empty base",
        leftExterior: homogeneousExterior,
        layers: [firstLayer],
        rightExterior: homogeneousExterior
      }
    })).toThrow("at least one harmonic count");
  });
});
