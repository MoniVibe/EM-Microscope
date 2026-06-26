import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { l4MaterialSamples } from "../materials";
import { runVectorRcwa2dSourceDrivenHarmonicConvergence } from "./vectorRcwa2dSourceDrivenConvergence";

const homogeneousExterior = {
  id: "vector-2d-source-driven-convergence-exterior",
  label: "Vector 2D source-driven convergence exterior",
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
  id: "vector-2d-source-driven-convergence-layer-a",
  label: "Vector 2D source-driven convergence layer A",
  thicknessM: 80e-9
};

const secondLayer = {
  ...homogeneousExterior,
  id: "vector-2d-source-driven-convergence-layer-b",
  label: "Vector 2D source-driven convergence layer B",
  thicknessM: 40e-9
};

describe("2D vector RCWA source-driven harmonic convergence", () => {
  it("emits a passing convergence report for a homogeneous self-stack", () => {
    const convergence = runVectorRcwa2dSourceDrivenHarmonicConvergence({
      id: "vector-2d-source-driven-convergence-homogeneous",
      label: "Vector 2D source-driven convergence homogeneous",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-source-driven-convergence-homogeneous-base",
        label: "Vector 2D source-driven convergence homogeneous base",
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

    const finalRow = convergence.report.rows.at(-1);
    const transmittedZero = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "transmitted-order-m0-n0");
    const powerPortAmplitude = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "power-port-amplitude-residual");
    const transmittedZeroElectricX = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "transmitted-order-m0-n0-electric-field-x-re");
    const transmittedZeroMagneticY = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "transmitted-order-m0-n0-magnetic-field-y-re");

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dSourceDrivenHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.report.schema).toBe("emmicro.validation.convergenceReport.v1");
    expect(convergence.report.solverKind).toBe("rigorous-rcwa");
    expect(convergence.harmonicCounts).toEqual([1, 3]);
    expect(convergence.runs).toHaveLength(2);
    expect(convergence.runs.every((run) => run.stackKind === "homogeneous-self-stack")).toBe(true);
    expect(convergence.runs.every((run) => run.powerPortAmplitudeResidual < 1e-9)).toBe(true);
    expect(convergence.runs.every((run) => run.stackModeSortingPermutationResidual === 0)).toBe(true);
    expect(convergence.runs.every((run) => (run.stackModeSortingEigenResidual ?? 1) < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 0)).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "power-port-amplitude-residual")).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "stack-mode-sorting-permutation-residual")).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "stack-mode-sorting-eigen-residual")).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "reflected-order-m-1-n-1")).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "reflected-order-m-1-n-1-electric-field-x-re")).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "transmitted-order-m0-n0-magnetic-field-y-re")).toBe(true);
    expect(transmittedZero?.maxDelta).toBeLessThan(1e-8);
    expect(powerPortAmplitude?.maxDelta).toBeLessThan(1e-8);
    expect(transmittedZeroElectricX?.maxDelta).toBeLessThan(1e-8);
    expect(transmittedZeroMagneticY?.maxDelta).toBeLessThan(1e-8);
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "reflectance")?.maxDelta).toBeLessThan(1e-8);
    expect(convergence.runs.every((run) => run.energyBalanceResidual < 1e-9)).toBe(true);
  });

  it("tracks planar Jones/TMM source-driven residual convergence for a homogeneous film stack", () => {
    const exterior = {
      ...homogeneousExterior,
      inclusionMaterial: l4MaterialSamples.air,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 1,
      fillFactorY: 1
    };
    const film = {
      ...firstLayer,
      id: "vector-2d-source-driven-convergence-sio2-film",
      label: "Vector 2D source-driven convergence SiO2 film",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2,
      fillFactorX: 1,
      fillFactorY: 1
    };
    const convergence = runVectorRcwa2dSourceDrivenHarmonicConvergence({
      id: "vector-2d-source-driven-convergence-planar-reference",
      label: "Vector 2D source-driven convergence planar reference",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-source-driven-convergence-planar-reference-base",
        label: "Vector 2D source-driven convergence planar reference base",
        leftExterior: exterior,
        layers: [film],
        rightExterior: exterior,
        incidentJones: {
          s: complex(1, 0.5),
          p: complex(0.25, -0.75)
        },
        sourceDrivenOrderFieldTolerance: 1e-8
      }
    });

    const finalRow = convergence.report.rows.at(-1);
    const planarJonesPower = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "planar-jones-power-residual");
    const planarJonesField = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "planar-jones-field-residual");

    expect(convergence.status).toBe("pass");
    expect(convergence.runs).toHaveLength(2);
    expect(convergence.runs.every((run) => run.stackKind === "homogeneous-stack")).toBe(true);
    expect(convergence.runs.every((run) => run.planarJonesPowerResidual !== null && run.planarJonesPowerResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => run.planarJonesFieldResidual !== null && run.planarJonesFieldResidual < 1e-8)).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "planar-jones-power-residual")).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "planar-jones-field-residual")).toBe(true);
    expect(planarJonesPower?.maxDelta).toBeLessThan(1e-8);
    expect(planarJonesField?.maxDelta).toBeLessThan(1e-8);
  });

  it("keeps patterned source-driven harmonic convergence diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...firstLayer,
      id: "vector-2d-source-driven-convergence-patterned",
      label: "Vector 2D source-driven convergence patterned",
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
    const convergence = runVectorRcwa2dSourceDrivenHarmonicConvergence({
      id: "vector-2d-source-driven-convergence-patterned-diagnostic",
      label: "Vector 2D source-driven convergence patterned diagnostic",
      harmonicCounts: [1],
      tolerance: 1e-6,
      spec: {
        id: "vector-2d-source-driven-convergence-patterned-base",
        label: "Vector 2D source-driven convergence patterned base",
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
    expect(Number.isFinite(convergence.runs[0]?.powerPortAmplitudeResidual)).toBe(true);
    expect(convergence.runs[0]?.stackModeSortingPermutationResidual).toBe(0);
    expect(Number.isFinite(convergence.runs[0]?.stackModeSortingEigenResidual ?? Number.NaN)).toBe(true);
    expect(convergence.runs[0]?.patternedProductionBlocker).toBe(1);
    expect(convergence.report.rows[0]?.observables.some((observable) => observable.id === "power-port-amplitude-residual")).toBe(true);
    expect(convergence.report.warnings.join(" ")).toContain("diagnostic-only");
    expect(convergence.report.warnings.join(" ")).toContain("fewer than two rows");
    expect(convergence.limitations.join(" ")).toContain("Patterned 2D source-driven convergence remains diagnostic-only");
  });
});
