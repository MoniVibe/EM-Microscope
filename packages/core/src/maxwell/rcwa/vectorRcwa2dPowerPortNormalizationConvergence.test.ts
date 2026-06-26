import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import {
  runVectorRcwa2dLiPowerPortStackNormalizationHarmonicConvergence,
  runVectorRcwa2dPowerPortNormalizationHarmonicConvergence,
  runVectorRcwa2dPowerPortStackNormalizationHarmonicConvergence
} from "./vectorRcwa2dPowerPortNormalizationConvergence";

const homogeneousExterior = {
  id: "vector-2d-power-port-convergence-exterior",
  label: "Vector 2D power port convergence exterior",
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
  id: "vector-2d-power-port-convergence-layer-a",
  label: "Vector 2D power port convergence layer A",
  thicknessM: 80e-9
};

const secondLayer = {
  ...homogeneousExterior,
  id: "vector-2d-power-port-convergence-layer-b",
  label: "Vector 2D power port convergence layer B",
  thicknessM: 40e-9
};

describe("2D vector RCWA power-port normalization harmonic convergence", () => {
  it("emits passing homogeneous direct layer power-port convergence evidence", () => {
    const convergence = runVectorRcwa2dPowerPortNormalizationHarmonicConvergence({
      id: "vector-2d-power-port-layer-convergence",
      label: "Vector 2D power-port layer convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-power-port-layer-convergence-base",
        label: "Vector 2D power-port layer convergence base",
        leftExterior: homogeneousExterior,
        layer: firstLayer,
        rightExterior: homogeneousExterior,
        tolerance: 1e-10,
        powerTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dPowerPortNormalizationHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("direct-layer");
    expect(convergence.runs.every((run) => run.structureKind === "homogeneous-self-layer")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.leftPropagatingUnitPowerResidual < 1e-8)).toBe(true);
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "vector-2d-power-port-layer-zero-order-x-s21-magnitude")?.maxDelta).toBeLessThan(1e-8);
  });

  it("emits passing homogeneous direct stack power-port convergence evidence", () => {
    const convergence = runVectorRcwa2dPowerPortStackNormalizationHarmonicConvergence({
      id: "vector-2d-power-port-stack-convergence",
      label: "Vector 2D power-port stack convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-power-port-stack-convergence-base",
        label: "Vector 2D power-port stack convergence base",
        leftExterior: homogeneousExterior,
        layers: [firstLayer, secondLayer],
        rightExterior: homogeneousExterior,
        tolerance: 1e-10,
        powerTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dPowerPortStackNormalizationHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("direct-stack");
    expect(convergence.runs.every((run) => run.structureKind === "homogeneous-self-stack")).toBe(true);
    expect(convergence.runs.every((run) => run.layerCount === 2)).toBe(true);
    expect(convergence.runs.every((run) => run.selfPowerReflectionResidual !== null && run.selfPowerReflectionResidual < 1e-8)).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-power-port-stack-left-unit-power-residual");
  });

  it("emits passing homogeneous Li stack power-port convergence evidence", () => {
    const convergence = runVectorRcwa2dLiPowerPortStackNormalizationHarmonicConvergence({
      id: "vector-2d-li-power-port-stack-convergence",
      label: "Vector 2D Li power-port stack convergence",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-li-power-port-stack-convergence-base",
        label: "Vector 2D Li power-port stack convergence base",
        leftExterior: homogeneousExterior,
        layers: [firstLayer, secondLayer],
        rightExterior: homogeneousExterior,
        liBiorthogonalStackTolerance: 1e-10,
        powerTolerance: 1e-10
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dLiPowerPortStackNormalizationHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.solverPath).toBe("li-biorthogonal-stack");
    expect(convergence.runs.every((run) => run.structureKind === "homogeneous-self-stack")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.rightTransformInverseResidual < 1e-8)).toBe(true);
    expect(convergence.report.rows[0]?.observables.map((item) => item.id)).toContain("vector-2d-li-power-port-stack-left-unit-power-residual");
  });

  it("keeps patterned stack power-port convergence diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...firstLayer,
      id: "vector-2d-power-port-stack-convergence-patterned-layer",
      label: "Vector 2D power-port stack convergence patterned layer",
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
    const convergence = runVectorRcwa2dPowerPortStackNormalizationHarmonicConvergence({
      id: "vector-2d-power-port-stack-convergence-patterned",
      label: "Vector 2D power-port stack convergence patterned",
      harmonicCounts: [1, 3],
      tolerance: 1e6,
      spec: {
        id: "vector-2d-power-port-stack-convergence-patterned-base",
        label: "Vector 2D power-port stack convergence patterned base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior,
        tolerance: 1e-6,
        powerTolerance: 1e-6
      }
    });

    expect(convergence.status).toBe("warning");
    expect(convergence.runs.every((run) => run.structureKind === "patterned-or-truncated-stack")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 1)).toBe(true);
    expect(convergence.runs.every((run) => Number.isFinite(run.maxPowerNormalizedScatteringMagnitude))).toBe(true);
    expect(convergence.report.warnings.join(" ")).toContain("diagnostic-only");
    expect(convergence.limitations.join(" ")).toContain("Patterned direct stack power-port convergence remains diagnostic-only");
  }, 10000);

  it("rejects empty harmonic sweeps", () => {
    expect(() => runVectorRcwa2dPowerPortStackNormalizationHarmonicConvergence({
      id: "vector-2d-power-port-stack-convergence-empty",
      label: "Vector 2D power-port stack convergence empty",
      harmonicCounts: [],
      spec: {
        id: "vector-2d-power-port-stack-convergence-empty-base",
        label: "Vector 2D power-port stack convergence empty base",
        leftExterior: homogeneousExterior,
        layers: [firstLayer],
        rightExterior: homogeneousExterior
      }
    })).toThrow("at least one harmonic count");
  });
});
