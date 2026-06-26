import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { runPlanarTmm } from "../planarTmm";
import { runRigorousRcwa1d } from "./rigorousRcwa1d";
import { runRigorousRcwa1dStack } from "./rigorousRcwa1dStack";

describe("rigorous 1D RCWA stack solver", () => {
  it("matches the single-layer solver for one patterned layer", () => {
    const layer = {
      id: "grating",
      label: "Grating",
      dutyCycle: 0.5,
      thicknessM: 150e-9,
      gratingMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air
    };
    const single = runRigorousRcwa1d({
      id: "single-layer",
      label: "Single layer",
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      angleRad: 0,
      polarization: "TE",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.air,
      ...layer,
      tolerance: 1e-6
    });
    const stack = runRigorousRcwa1dStack({
      id: "single-layer-stack",
      label: "Single layer stack",
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      angleRad: 0,
      polarization: "TE",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.air,
      layers: [{ kind: "patterned-layer", ...layer }],
      tolerance: 1e-6
    });

    expect(stack.status).toBe("computed");
    if (stack.status !== "computed") throw new Error("expected computed stack");
    expect(stack.totalReflectance).toBeCloseTo(single.totalReflectance, 12);
    expect(stack.totalTransmittance).toBeCloseTo(single.totalTransmittance, 12);
    expect(stack.scattering.method).toBe("redheffer-star-product");
    expect(stack.patternedLayerResults).toHaveLength(1);
  });

  it("computes a spacer-separated two-pattern stack with bounded lossless energy residual", () => {
    const stack = runRigorousRcwa1dStack({
      id: "two-pattern-stack",
      label: "Two pattern stack",
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      angleRad: 0,
      polarization: "TE",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.air,
      layers: [
        { kind: "patterned-layer", id: "top", label: "Top grating", dutyCycle: 0.45, thicknessM: 90e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
        { kind: "homogeneous-spacer", id: "gap", label: "Air gap", material: l4MaterialSamples.air, thicknessM: 120e-9 },
        { kind: "patterned-layer", id: "bottom", label: "Bottom grating", dutyCycle: 0.55, thicknessM: 80e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air }
      ],
      tolerance: 1e-6
    });

    expect(stack.status).toBe("computed");
    if (stack.status !== "computed") throw new Error("expected computed stack");
    expect(stack.patternedLayerResults).toHaveLength(2);
    expect(stack.scattering.cascadeStageCount).toBe(3);
    expect(stack.totalReflectance + stack.totalTransmittance).toBeCloseTo(1, 5);
  });

  it("validates homogeneous-equivalent stacks against planar TMM", () => {
    const stack = runRigorousRcwa1dStack({
      id: "homogeneous-stack",
      label: "Homogeneous stack",
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      angleRad: 0.1,
      polarization: "TM",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.bk7,
      layers: [
        { kind: "patterned-layer", id: "sio2", label: "SiO2", dutyCycle: 1, thicknessM: 100e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
        { kind: "homogeneous-spacer", id: "mgf2", label: "MgF2", material: l4MaterialSamples.mgf2, thicknessM: 80e-9 }
      ],
      tolerance: 1e-8
    });
    const tmm = runPlanarTmm({
      id: "homogeneous-stack-tmm",
      label: "Homogeneous stack TMM",
      wavelengthM: 550e-9,
      angleRad: 0.1,
      polarization: "TM",
      incidentMedium: l4MaterialSamples.air,
      substrateMedium: l4MaterialSamples.bk7,
      layers: [
        { id: "sio2", label: "SiO2", material: l4MaterialSamples.sio2, thicknessM: 100e-9 },
        { id: "mgf2", label: "MgF2", material: l4MaterialSamples.mgf2, thicknessM: 80e-9 }
      ]
    });

    expect(stack.status).toBe("computed");
    if (stack.status !== "computed") throw new Error("expected computed stack");
    expect(stack.planarLimit?.reflectanceResidual).toBeLessThan(1e-8);
    expect(stack.totalReflectance).toBeCloseTo(tmm.reflectance, 8);
    expect(stack.totalTransmittance).toBeCloseTo(tmm.transmittance, 8);
  });

  it("mode-matches directly touching patterned layers with a bounded residual", () => {
    const stack = runRigorousRcwa1dStack({
      id: "adjacent-patterns",
      label: "Adjacent patterns",
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      angleRad: 0,
      polarization: "TE",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.air,
      layers: [
        { kind: "patterned-layer", id: "top", label: "Top", dutyCycle: 0.45, thicknessM: 90e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
        { kind: "patterned-layer", id: "bottom", label: "Bottom", dutyCycle: 0.55, thicknessM: 80e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air }
      ]
    });

    expect(stack.status).toBe("computed");
    if (stack.status !== "computed") throw new Error("expected computed stack");
    expect(stack.scattering.method).toBe("direct-global-boundary-solve");
    expect(stack.stackBoundaryResidual?.maxRelativeResidual).toBeLessThan(1e-9);
    expect(stack.patternedInterfaceCascade?.method).toBe("modal-interface-redheffer-cascade");
    expect(stack.patternedInterfaceCascade?.cascadeStageCount).toBe(5);
    expect(stack.patternedInterfaceCascade?.directScatteringResidual).toBeLessThan(1e-8);
    expect(stack.patternedLayerResults).toHaveLength(2);
    expect(stack.totalReflectance + stack.totalTransmittance).toBeCloseTo(1, 5);
  });

  it("validates directly touching homogeneous-equivalent patterned layers against planar TMM", () => {
    const stack = runRigorousRcwa1dStack({
      id: "adjacent-planar-patterns",
      label: "Adjacent planar patterns",
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      angleRad: 0.12,
      polarization: "TM",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.bk7,
      layers: [
        { kind: "patterned-layer", id: "top", label: "Top", dutyCycle: 1, thicknessM: 90e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
        { kind: "patterned-layer", id: "bottom", label: "Bottom", dutyCycle: 1, thicknessM: 80e-9, gratingMaterial: l4MaterialSamples.mgf2, backgroundMaterial: l4MaterialSamples.air }
      ],
      tolerance: 1e-8
    });
    const tmm = runPlanarTmm({
      id: "adjacent-planar-patterns-tmm",
      label: "Adjacent planar patterns TMM",
      wavelengthM: 550e-9,
      angleRad: 0.12,
      polarization: "TM",
      incidentMedium: l4MaterialSamples.air,
      substrateMedium: l4MaterialSamples.bk7,
      layers: [
        { id: "top", label: "Top", material: l4MaterialSamples.sio2, thicknessM: 90e-9 },
        { id: "bottom", label: "Bottom", material: l4MaterialSamples.mgf2, thicknessM: 80e-9 }
      ]
    });

    expect(stack.status).toBe("computed");
    if (stack.status !== "computed") throw new Error("expected computed stack");
    expect(stack.scattering.method).toBe("direct-global-boundary-solve");
    expect(stack.patternedInterfaceCascade?.directScatteringResidual).toBeLessThan(1e-8);
    expect(stack.planarLimit?.reflectanceResidual).toBeLessThan(1e-8);
    expect(stack.totalReflectance).toBeCloseTo(tmm.reflectance, 8);
    expect(stack.totalTransmittance).toBeCloseTo(tmm.transmittance, 8);
  });
});
