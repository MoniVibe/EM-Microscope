import { describe, expect, it } from "vitest";
import { cadd, cmul } from "../complex";
import { l4MaterialSamples } from "../materials";
import { solveHomogeneousVectorRcwa2dLayerModes } from "./vectorRcwa2dLayerModes";

describe("2D vector RCWA homogeneous layer modes", () => {
  it("creates two analytic vector modes per harmonic with a stable planar zero order", () => {
    const result = solveHomogeneousVectorRcwa2dLayerModes({
      id: "homogeneous-vector-modes",
      label: "Homogeneous vector modes",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0,
      phiRad: 0,
      harmonicCountX: 3,
      harmonicCountY: 3,
      incidentMedium: l4MaterialSamples.air,
      layerMaterial: l4MaterialSamples.sio2
    });
    const zeroModes = result.modes.filter((mode) => mode.m === 0 && mode.n === 0);

    expect(result.schema).toBe("emmicro.maxwell.rcwa.vector2dHomogeneousLayerModes.v1");
    expect(result.scalarModeCount).toBe(9);
    expect(result.vectorModeCount).toBe(18);
    expect(zeroModes).toHaveLength(2);
    expect(zeroModes.every((mode) => mode.normalizedKz.re === l4MaterialSamples.sio2.refractiveIndex.n)).toBe(true);
    expect(zeroModes.every((mode) => mode.transversalityResidual < 1e-12)).toBe(true);
    expect(result.maxTransversalityResidual).toBeLessThan(1e-12);
  });

  it("keeps conical s and p modes transverse to the complex wavevector", () => {
    const result = solveHomogeneousVectorRcwa2dLayerModes({
      id: "conical-vector-modes",
      label: "Conical vector modes",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.18,
      phiRad: 0.7,
      harmonicCountX: 3,
      harmonicCountY: 3,
      incidentMedium: l4MaterialSamples.air,
      layerMaterial: l4MaterialSamples.bk7
    });
    const zeroS = result.modes.find((mode) => mode.m === 0 && mode.n === 0 && mode.polarization === "s")!;
    const zeroP = result.modes.find((mode) => mode.m === 0 && mode.n === 0 && mode.polarization === "p")!;

    expect(zeroS.transversalityResidual).toBeLessThan(1e-12);
    expect(zeroP.transversalityResidual).toBeLessThan(1e-12);
    expect(dotElectric(zeroS.electricField, zeroP.electricField)).toBeLessThan(1e-12);
    expect(zeroS.propagating).toBe(true);
    expect(zeroP.propagating).toBe(true);
  });

  it("uses the outgoing evanescent branch for high diffraction orders", () => {
    const result = solveHomogeneousVectorRcwa2dLayerModes({
      id: "evanescent-vector-modes",
      label: "Evanescent vector modes",
      wavelengthM: 700e-9,
      periodXM: 250e-9,
      periodYM: 250e-9,
      thetaRad: 0,
      phiRad: 0,
      harmonicCountX: 3,
      harmonicCountY: 3,
      incidentMedium: l4MaterialSamples.air,
      layerMaterial: l4MaterialSamples.air
    });
    const highOrder = result.modes.find((mode) => mode.m === 1 && mode.n === 0 && mode.polarization === "s")!;

    expect(highOrder.normalizedKz.re).toBeCloseTo(0, 12);
    expect(highOrder.normalizedKz.im).toBeGreaterThan(0);
    expect(highOrder.propagating).toBe(false);
    expect(highOrder.transversalityResidual).toBeLessThan(1e-12);
  });
});

function dotElectric(a: ReturnType<typeof solveHomogeneousVectorRcwa2dLayerModes>["modes"][number]["electricField"], b: ReturnType<typeof solveHomogeneousVectorRcwa2dLayerModes>["modes"][number]["electricField"]): number {
  const value = cadd(cadd(cmul(a[0], b[0]), cmul(a[1], b[1])), cmul(a[2], b[2]));
  return Math.hypot(value.re, value.im);
}
