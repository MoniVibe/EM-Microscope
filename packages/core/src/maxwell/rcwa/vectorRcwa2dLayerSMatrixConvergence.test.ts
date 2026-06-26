import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import {
  runVectorRcwa2dBiorthogonalLayerSMatrixHarmonicConvergence,
  runVectorRcwa2dLayerSMatrixHarmonicConvergence,
  runVectorRcwa2dLiBiorthogonalLayerSMatrixHarmonicConvergence
} from "./vectorRcwa2dLayerSMatrixConvergence";

const homogeneousExterior = {
  id: "vector-2d-layer-convergence-exterior",
  label: "Vector 2D layer convergence exterior",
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

const homogeneousLayer = {
  ...homogeneousExterior,
  id: "vector-2d-layer-convergence-core",
  label: "Vector 2D layer convergence core",
  thicknessM: 120e-9
};

describe("2D vector RCWA layer S-matrix harmonic convergence", () => {
  it("emits passing homogeneous direct layer S-matrix convergence evidence", () => {
    const convergence = runVectorRcwa2dLayerSMatrixHarmonicConvergence({
      id: "vector-2d-layer-smatrix-convergence",
      label: "Vector 2D layer S-matrix convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-layer-smatrix-convergence-base",
        label: "Vector 2D layer S-matrix convergence base",
        leftExterior: homogeneousExterior,
        layer: homogeneousLayer,
        rightExterior: homogeneousExterior,
        tolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dLayerSMatrixHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("direct");
    expect(convergence.runs.every((run) => run.assemblyKind === "homogeneous-self-layer")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.maxInterfaceResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxInterfaceSystemConditionNumber))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxRedhefferDenominatorConditionNumber))).toBe(true);
    expect(convergence.runs.every((run) => run.maxModeSortingPermutationResidual === 0)).toBe(true);
    expect(convergence.runs.every((run) => (run.maxModeSortingEigenResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-layer-smatrix-max-interface-condition-excess");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-layer-smatrix-redheffer-denominator-condition-excess");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-layer-smatrix-mode-sorting-permutation-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-layer-smatrix-mode-sorting-eigen-residual");
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "vector-2d-layer-smatrix-zero-order-x-s21-magnitude")?.maxDelta).toBeLessThan(1e-8);
  });

  it("emits passing homogeneous biorthogonal layer S-matrix convergence evidence", () => {
    const convergence = runVectorRcwa2dBiorthogonalLayerSMatrixHarmonicConvergence({
      id: "vector-2d-biorthogonal-layer-smatrix-convergence",
      label: "Vector 2D biorthogonal layer S-matrix convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-biorthogonal-layer-smatrix-convergence-base",
        label: "Vector 2D biorthogonal layer S-matrix convergence base",
        leftExterior: homogeneousExterior,
        layer: homogeneousLayer,
        rightExterior: homogeneousExterior,
        biorthogonalLayerTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dBiorthogonalLayerSMatrixHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("biorthogonal");
    expect(convergence.runs.every((run) => run.assemblyKind === "homogeneous-self-layer")).toBe(true);
    expect(convergence.runs.every((run) => (run.directAgreementResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxInterfaceSystemConditionNumber))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxRedhefferDenominatorConditionNumber))).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-biorthogonal-layer-smatrix-direct-agreement-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-biorthogonal-layer-smatrix-projected-interface-condition-excess");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-biorthogonal-layer-smatrix-redheffer-denominator-condition-excess");
  });

  it("emits passing homogeneous Li biorthogonal layer S-matrix convergence evidence", () => {
    const convergence = runVectorRcwa2dLiBiorthogonalLayerSMatrixHarmonicConvergence({
      id: "vector-2d-li-biorthogonal-layer-smatrix-convergence",
      label: "Vector 2D Li biorthogonal layer S-matrix convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-li-biorthogonal-layer-smatrix-convergence-base",
        label: "Vector 2D Li biorthogonal layer S-matrix convergence base",
        leftExterior: homogeneousExterior,
        layer: homogeneousLayer,
        rightExterior: homogeneousExterior,
        liBiorthogonalLayerTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dLiBiorthogonalLayerSMatrixHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("li-biorthogonal");
    expect(convergence.runs.every((run) => run.assemblyKind === "homogeneous-self-layer")).toBe(true);
    expect(convergence.runs.every((run) => (run.directAgreementResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxInterfaceSystemConditionNumber))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxRedhefferDenominatorConditionNumber))).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-biorthogonal-layer-smatrix-direct-agreement-residual");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-biorthogonal-layer-smatrix-projected-interface-condition-excess");
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-biorthogonal-layer-smatrix-redheffer-denominator-condition-excess");
  });

  it("keeps patterned layer S-matrix convergence diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-layer-smatrix-convergence-patterned-layer",
      label: "Vector 2D layer S-matrix convergence patterned layer",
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
    const convergence = runVectorRcwa2dLayerSMatrixHarmonicConvergence({
      id: "vector-2d-layer-smatrix-convergence-patterned",
      label: "Vector 2D layer S-matrix convergence patterned",
      harmonicCounts: [1, 3],
      tolerance: 1e6,
      spec: {
        id: "vector-2d-layer-smatrix-convergence-patterned-base",
        label: "Vector 2D layer S-matrix convergence patterned base",
        leftExterior: exterior,
        layer: patterned,
        rightExterior: exterior,
        tolerance: 1e-6
      }
    });

    expect(convergence.status).toBe("warning");
    expect(convergence.runs.every((run) => run.assemblyKind === "patterned-or-truncated-layer")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 1)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxScatteringMagnitude))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxInterfaceSystemConditionNumber))).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxRedhefferDenominatorConditionNumber))).toBe(true);
    expect(convergence.runs.every((run) => run.maxModeSortingPermutationResidual === 0)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxModeSortingEigenResidual ?? Number.NaN))).toBe(true);
    expect(convergence.report.warnings.join(" ")).toContain("diagnostic-only");
    expect(convergence.report.warnings.join(" ")).toContain("uses mode-sorting diagnostics");
    expect(convergence.limitations.join(" ")).toContain("uses mode-sorting diagnostics");
  }, 10000);

  it("rejects empty harmonic sweeps", () => {
    expect(() => runVectorRcwa2dLayerSMatrixHarmonicConvergence({
      id: "vector-2d-layer-smatrix-convergence-empty",
      label: "Vector 2D layer S-matrix convergence empty",
      harmonicCounts: [],
      spec: {
        id: "vector-2d-layer-smatrix-convergence-empty-base",
        label: "Vector 2D layer S-matrix convergence empty base",
        leftExterior: homogeneousExterior,
        layer: homogeneousLayer,
        rightExterior: homogeneousExterior
      }
    })).toThrow("at least one harmonic count");
  });
});
