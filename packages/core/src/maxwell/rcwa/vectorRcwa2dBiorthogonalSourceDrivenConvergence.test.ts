import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { l4MaterialSamples } from "../materials";
import { runVectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergence } from "./vectorRcwa2dBiorthogonalSourceDrivenConvergence";

const homogeneousExterior = {
  id: "vector-2d-biorthogonal-source-driven-convergence-exterior",
  label: "Vector 2D biorthogonal source-driven convergence exterior",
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
  id: "vector-2d-biorthogonal-source-driven-convergence-layer-a",
  label: "Vector 2D biorthogonal source-driven convergence layer A",
  thicknessM: 80e-9
};

const secondLayer = {
  ...homogeneousExterior,
  id: "vector-2d-biorthogonal-source-driven-convergence-layer-b",
  label: "Vector 2D biorthogonal source-driven convergence layer B",
  thicknessM: 40e-9
};

describe("2D vector RCWA biorthogonal source-driven harmonic convergence", () => {
  it("emits a passing convergence report for a homogeneous self-stack", () => {
    const convergence = runVectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergence({
      id: "vector-2d-biorthogonal-source-driven-convergence-homogeneous",
      label: "Vector 2D biorthogonal source-driven convergence homogeneous",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-biorthogonal-source-driven-convergence-homogeneous-base",
        label: "Vector 2D biorthogonal source-driven convergence homogeneous base",
        leftExterior: homogeneousExterior,
        layers: [firstLayer, secondLayer],
        rightExterior: homogeneousExterior,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        biorthogonalSourceDrivenOrderFieldTolerance: 1e-9
      }
    });

    const finalRow = convergence.report.rows.at(-1);
    const transmittedZero = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "transmitted-order-m0-n0");
    const transmittedZeroElectricX = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "transmitted-order-m0-n0-electric-field-x-re");
    const transmittedZeroMagneticY = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "transmitted-order-m0-n0-magnetic-field-y-re");
    const directPowerPortAmplitude = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "direct-power-port-amplitude-residual");
    const directAgreement = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "direct-order-power-residual");
    const directFieldAgreement = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "direct-order-field-residual");

    expect(convergence.schema).toBe("emmicro.maxwell.rcwa.vector2dBiorthogonalSourceDrivenHarmonicConvergence.v1");
    expect(convergence.status).toBe("pass");
    expect(convergence.report.schema).toBe("emmicro.validation.convergenceReport.v1");
    expect(convergence.report.solverKind).toBe("rigorous-rcwa");
    expect(convergence.harmonicCounts).toEqual([1, 3]);
    expect(convergence.runs).toHaveLength(2);
    expect(convergence.runs.every((run) => run.stackKind === "homogeneous-self-stack")).toBe(true);
    expect(convergence.runs.every((run) => run.patternedProductionBlocker === 0)).toBe(true);
    expect(convergence.runs.every((run) => run.directPowerPortAmplitudeResidual < 1e-9)).toBe(true);
    expect(convergence.runs.every((run) => run.directOrderPowerResidual < 1e-9)).toBe(true);
    expect(convergence.runs.every((run) => run.directOrderFieldResidual < 1e-9)).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "direct-power-port-amplitude-residual")).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "reflected-order-m-1-n-1")).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "reflected-order-m-1-n-1-electric-field-x-re")).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "transmitted-order-m0-n0-magnetic-field-y-re")).toBe(true);
    expect(transmittedZero?.maxDelta).toBeLessThan(1e-8);
    expect(transmittedZeroElectricX?.maxDelta).toBeLessThan(1e-8);
    expect(transmittedZeroMagneticY?.maxDelta).toBeLessThan(1e-8);
    expect(directPowerPortAmplitude?.maxDelta).toBeLessThan(1e-8);
    expect(directAgreement?.maxDelta).toBeLessThan(1e-8);
    expect(directFieldAgreement?.maxDelta).toBeLessThan(1e-8);
    expect(convergence.report.maxDeltaByObservable.find((item) => item.observableId === "reflectance")?.maxDelta).toBeLessThan(1e-8);
    expect(convergence.runs.every((run) => run.energyBalanceResidual < 1e-9)).toBe(true);
  });

  it("tracks inherited direct planar Jones/TMM residual convergence for a homogeneous film stack", () => {
    const exterior = {
      ...homogeneousExterior,
      inclusionMaterial: l4MaterialSamples.air,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 1,
      fillFactorY: 1
    };
    const film = {
      ...firstLayer,
      id: "vector-2d-biorthogonal-source-driven-convergence-sio2-film",
      label: "Vector 2D biorthogonal source-driven convergence SiO2 film",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2,
      fillFactorX: 1,
      fillFactorY: 1
    };
    const convergence = runVectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergence({
      id: "vector-2d-biorthogonal-source-driven-convergence-planar-reference",
      label: "Vector 2D biorthogonal source-driven convergence planar reference",
      harmonicCounts: [1, 3],
      tolerance: 1e-8,
      spec: {
        id: "vector-2d-biorthogonal-source-driven-convergence-planar-reference-base",
        label: "Vector 2D biorthogonal source-driven convergence planar reference base",
        leftExterior: exterior,
        layers: [film],
        rightExterior: exterior,
        incidentJones: {
          s: complex(1, 0.5),
          p: complex(0.25, -0.75)
        },
        biorthogonalSourceDrivenOrderFieldTolerance: 1e-8
      }
    });

    const finalRow = convergence.report.rows.at(-1);
    const directPlanarJonesPower = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "direct-planar-jones-power-residual");
    const directPlanarJonesField = convergence.report.maxDeltaByObservable.find((item) => item.observableId === "direct-planar-jones-field-residual");

    expect(convergence.status).toBe("pass");
    expect(convergence.runs).toHaveLength(2);
    expect(convergence.runs.every((run) => run.stackKind === "homogeneous-stack")).toBe(true);
    expect(convergence.runs.every((run) => run.directPlanarJonesPowerResidual !== null && run.directPlanarJonesPowerResidual < 1e-8)).toBe(true);
    expect(convergence.runs.every((run) => run.directPlanarJonesFieldResidual !== null && run.directPlanarJonesFieldResidual < 1e-8)).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "direct-planar-jones-power-residual")).toBe(true);
    expect(finalRow?.observables.some((observable) => observable.id === "direct-planar-jones-field-residual")).toBe(true);
    expect(directPlanarJonesPower?.maxDelta).toBeLessThan(1e-8);
    expect(directPlanarJonesField?.maxDelta).toBeLessThan(1e-8);
  });

  it("keeps patterned biorthogonal source-driven harmonic convergence diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...firstLayer,
      id: "vector-2d-biorthogonal-source-driven-convergence-patterned",
      label: "Vector 2D biorthogonal source-driven convergence patterned",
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
    const convergence = runVectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergence({
      id: "vector-2d-biorthogonal-source-driven-convergence-patterned-diagnostic",
      label: "Vector 2D biorthogonal source-driven convergence patterned diagnostic",
      harmonicCounts: [1],
      tolerance: 1e-6,
      spec: {
        id: "vector-2d-biorthogonal-source-driven-convergence-patterned-base",
        label: "Vector 2D biorthogonal source-driven convergence patterned base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior,
        incidentJones: {
          s: complex(1),
          p: complex(0.2, 0.1)
        },
        biorthogonalSourceDrivenOrderFieldTolerance: 1e-6
      }
    });

    expect(convergence.status).toBe("warning");
    expect(convergence.report.status).toBe("warning");
    expect(convergence.runs).toHaveLength(1);
    expect(convergence.runs[0]?.stackKind).toBe("patterned-or-truncated-stack");
    expect(Number.isFinite(convergence.runs[0]?.directPowerPortAmplitudeResidual)).toBe(true);
    expect(convergence.runs[0]?.patternedProductionBlocker).toBe(1);
    expect(convergence.report.rows[0]?.observables.some((observable) => observable.id === "direct-power-port-amplitude-residual")).toBe(true);
    expect(convergence.report.warnings.join(" ")).toContain("diagnostic-only");
    expect(convergence.report.warnings.join(" ")).toContain("fewer than two rows");
    expect(convergence.limitations.join(" ")).toContain("Patterned 2D biorthogonal source-driven convergence remains diagnostic-only");
  });
});
