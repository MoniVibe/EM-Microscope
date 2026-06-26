import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { l4MaterialSamples } from "../materials";
import { runVectorRcwa2dNearFieldHarmonicConvergence } from "./vectorRcwa2dNearFieldConvergence";

const homogeneousExterior = {
  id: "vector-2d-near-field-convergence-exterior",
  label: "Vector 2D near-field convergence exterior",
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
  admittanceTolerance: 1e-10
};

const firstLayer = {
  ...homogeneousExterior,
  id: "vector-2d-near-field-convergence-layer-a",
  label: "Vector 2D near-field convergence layer A",
  thicknessM: 80e-9
};

const secondLayer = {
  ...homogeneousExterior,
  id: "vector-2d-near-field-convergence-layer-b",
  label: "Vector 2D near-field convergence layer B",
  thicknessM: 40e-9
};

describe("2D vector RCWA near-field harmonic convergence", () => {
  it("emits a passing homogeneous self-stack near-field convergence report", () => {
    const convergence = runVectorRcwa2dNearFieldHarmonicConvergence({
      id: "vector-2d-near-field-convergence-homogeneous",
      label: "Vector 2D near-field convergence homogeneous",
      harmonicCounts: [1, 3],
      xSampleCount: 1,
      ySampleCount: 1,
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-near-field-convergence-homogeneous-base",
        label: "Vector 2D near-field convergence homogeneous base",
        leftExterior: homogeneousExterior,
        layers: [firstLayer, secondLayer],
        rightExterior: homogeneousExterior,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        sourceDrivenOrderFieldTolerance: 1e-9
      }
    });

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dNearFieldHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.harmonicCounts).toEqual([1, 3]);
    expect(convergence.runs).toHaveLength(2);
    expect(convergence.runs.every((run) => run.stackKind === "homogeneous-self-stack")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.maxElectricTransversalityResidual < 1e-9)).toBe(true);
    expect(convergence.runs.every((run) => run.maxMagneticTransversalityResidual < 1e-9)).toBe(true);
    expect(convergence.runs.every((run) => (run.outputOrderFieldResidual ?? 1) < 1e-9)).toBe(true);
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "vector-2d-near-field-electric-intensity")?.maxDelta).toBeLessThan(1e-8);
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "vector-2d-near-field-output-order-field-residual")?.maxDelta).toBeLessThan(1e-8);
    expect(convergence.report.rows.at(-1)?.observables.some((observable) => observable.id === "vector-2d-near-field-electric-intensity-z0-s0")).toBe(true);
  }, 10000);

  it("emits a passing TMM-backed homogeneous planar-stack near-field convergence report", () => {
    const exterior = {
      ...homogeneousExterior,
      inclusionMaterial: l4MaterialSamples.air,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 1,
      fillFactorY: 1
    };
    const film = {
      ...firstLayer,
      id: "vector-2d-near-field-convergence-sio2-film",
      label: "Vector 2D near-field convergence SiO2 film",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2,
      fillFactorX: 1,
      fillFactorY: 1
    };
    const convergence = runVectorRcwa2dNearFieldHarmonicConvergence({
      id: "vector-2d-near-field-convergence-planar-stack",
      label: "Vector 2D near-field convergence planar stack",
      harmonicCounts: [1, 3],
      xSampleCount: 1,
      ySampleCount: 1,
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-near-field-convergence-planar-stack-base",
        label: "Vector 2D near-field convergence planar stack base",
        leftExterior: exterior,
        layers: [film],
        rightExterior: exterior,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        sourceDrivenOrderFieldTolerance: 1e-8
      }
    });

    expect(convergence.status).toBe("pass");
    expect(convergence.runs).toHaveLength(2);
    expect(convergence.runs.every((run) => run.method === "planar-tmm-backed-homogeneous-stack-near-field-monitor")).toBe(true);
    expect(convergence.runs.every((run) => run.stackKind === "homogeneous-stack")).toBe(true);
    expect(convergence.runs.every((run) => run.planarTmmReferenceHashes?.te?.match(/^[0-9a-f]+$/))).toBe(true);
    expect(convergence.runs.every((run) => run.planarTmmReferenceHashes?.tm?.match(/^[0-9a-f]+$/))).toBe(true);
    expect(convergence.runs.every((run) => run.nonSelfStackProductionBlocker === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.maxFluxConsistencyResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => (run.outputOrderFieldResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "vector-2d-near-field-output-order-field-residual")?.maxDelta).toBeLessThan(1e-8);
  }, 10000);

  it("keeps patterned 2D vector near-field convergence diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...firstLayer,
      id: "vector-2d-near-field-convergence-patterned",
      label: "Vector 2D near-field convergence patterned",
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
    const convergence = runVectorRcwa2dNearFieldHarmonicConvergence({
      id: "vector-2d-near-field-convergence-patterned-diagnostic",
      label: "Vector 2D near-field convergence patterned diagnostic",
      harmonicCounts: [1],
      xSampleCount: 1,
      ySampleCount: 1,
      tolerance: 1e-6,
      spec: {
        id: "vector-2d-near-field-convergence-patterned-base",
        label: "Vector 2D near-field convergence patterned base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior,
        incidentJones: {
          s: complex(1),
          p: complex(0.2, 0.1)
        },
        sourceDrivenOrderFieldTolerance: 1e-6
      }
    });

    expect(convergence.status).toBe("warning");
    expect(convergence.report.status).toBe("warning");
    expect(convergence.runs).toHaveLength(1);
    expect(convergence.runs[0]?.stackKind).toBe("patterned-or-truncated-stack");
    expect(convergence.runs[0]?.patternedProductionBlocker).toBe(1);
    expect(convergence.report.warnings.join(" ")).toContain("diagnostic-only");
    expect(convergence.report.warnings.join(" ")).toContain("fewer than two rows");
  });
});
