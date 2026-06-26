import { describe, expect, it } from "vitest";
import { createFdtd2dScene, initializeFdtd2dState, stepFdtd2dState } from "../fdtd/fdtd2dSandbox";
import { assertNoIntensityOnlyDiffractionOrders, modalEnergyResidual } from "../physics/modes";
import { l4MaterialSamples } from "./materials";
import { createDefaultRcwaPreviewSpec, runRcwaPreview } from "./rcwaPreview";
import { runPlanarTmm, type PlanarTmmInput } from "./planarTmm";
import {
  fdtd2dStateToFieldContract,
  planarTmmToModalScattering,
  rcwaPreviewToModalScattering
} from "./physicsAdapters";

describe("physics contract adapters for existing solvers", () => {
  it("maps planar TMM to complex modal scattering without losing r/t phase", () => {
    const input: PlanarTmmInput = {
      id: "adapter-tmm",
      label: "Adapter TMM",
      wavelengthM: 550e-9,
      angleRad: 0.1,
      polarization: "TE",
      incidentMedium: l4MaterialSamples.air,
      substrateMedium: l4MaterialSamples.bk7,
      layers: [{ id: "mgf2", label: "MgF2", material: l4MaterialSamples.mgf2, thicknessM: 100e-9 }]
    };
    const tmm = runPlanarTmm(input);
    const contract = planarTmmToModalScattering(input, tmm);

    expect(contract.schema).toBe("emmicro.physics.modalScattering.v1");
    expect(contract.diagnostics.solverKind).toBe("planar-tmm");
    expect(contract.reflectedOrders).toHaveLength(1);
    expect(contract.transmittedOrders).toHaveLength(1);
    expect(contract.reflectedOrders[0]?.electricField[1].re).toBeCloseTo(tmm.amplitudeReflection.re, 12);
    expect(contract.transmittedOrders[0]?.electricField[1].im).toBeCloseTo(tmm.amplitudeTransmission.im, 12);
    expect(modalEnergyResidual(contract, tmm.absorbance)).toBeLessThan(1e-9);
    expect(() => assertNoIntensityOnlyDiffractionOrders(contract)).not.toThrow();
  });

  it("maps RCWA preview orders but marks them as heuristic real-amplitude placeholders", () => {
    const spec = createDefaultRcwaPreviewSpec({ harmonicCount: 5 });
    const result = runRcwaPreview(spec);
    const contract = rcwaPreviewToModalScattering(spec, result);

    expect(contract.diagnostics.solverKind).toBe("heuristic-preview");
    expect(contract.diagnostics.approximationLabels).toContain("heuristic-order-power-redistribution");
    expect(contract.reflectedOrders).toHaveLength(5);
    expect(contract.transmittedOrders).toHaveLength(5);
    expect(contract.transmittedOrders.some((order) => order.approximation?.includes("real-amplitude"))).toBe(true);
    expect(contract.diagnostics.warnings.join(" ")).toContain("Not a Maxwell RCWA solution");
    expect(() => assertNoIntensityOnlyDiffractionOrders(contract)).not.toThrow();
  });

  it("maps bounded 2D FDTD state to explicit instantaneous E/H samples", () => {
    const scene = createFdtd2dScene({ grid: { ...createFdtd2dScene().grid, nx: 48, ny: 40, maxStepsPerRun: 80 } });
    const state = initializeFdtd2dState(scene);
    stepFdtd2dState(state, 20);
    const contract = fdtd2dStateToFieldContract(state, { stride: 8, maxSamples: 16 });

    expect(contract.schema).toBe("emmicro.physics.fdtd2dFieldContract.v1");
    expect(contract.diagnostics.solverKind).toBe("fdtd");
    expect(contract.diagnostics.approximationLabels).toContain("bounded-2d-tmz-diagnostic");
    expect(contract.samples.length).toBeGreaterThan(0);
    expect(contract.samples.length).toBeLessThanOrEqual(16);
    expect(contract.samples.some((sample) => Math.abs(sample.electricField[2].re) > 0 || Math.abs(sample.magneticField[0].re) > 0 || Math.abs(sample.magneticField[1].re) > 0)).toBe(true);
    expect(contract.diagnostics.warnings.join(" ")).toContain("instantaneous real TMz");
  });
});
