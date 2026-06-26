import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { runPlanarTmm, type MaxwellPolarization } from "../planarTmm";
import { runRigorousPlanarRcwaStack } from "./planarRcwaStack";

describe("rigorous planar RCWA S-matrix stack", () => {
  it.each(["TE", "TM"] as const)("matches planar TMM for a lossless multilayer %s stack", (polarization: MaxwellPolarization) => {
    const spec = {
      id: `planar-rcwa-stack-${polarization}`,
      label: `Planar RCWA stack ${polarization}`,
      wavelengthM: 550e-9,
      periodM: 1.1e-6,
      angleRad: 0.17,
      polarization,
      harmonicCount: 7,
      incidentMedium: l4MaterialSamples.air,
      substrateMedium: l4MaterialSamples.bk7,
      layers: [
        { id: "mgf2", label: "MgF2", material: l4MaterialSamples.mgf2, thicknessM: 92e-9 },
        { id: "tio2", label: "TiO2", material: l4MaterialSamples.tio2, thicknessM: 48e-9 },
        { id: "sio2", label: "SiO2", material: l4MaterialSamples.sio2, thicknessM: 110e-9 }
      ],
      tolerance: 1e-9
    };
    const rcwa = runRigorousPlanarRcwaStack(spec);
    const tmm = runPlanarTmm({
      id: "planar-tmm-stack",
      label: "Planar TMM stack",
      wavelengthM: spec.wavelengthM,
      angleRad: spec.angleRad,
      polarization,
      incidentMedium: spec.incidentMedium,
      substrateMedium: spec.substrateMedium,
      layers: spec.layers
    });

    expect(rcwa.scattering.method).toBe("redheffer-star-product");
    expect(rcwa.scattering.channelCount).toBe(7);
    expect(rcwa.scattering.cascadeStageCount).toBe(7);
    expect(rcwa.planarLimit.reflectanceResidual).toBeLessThan(1e-9);
    expect(rcwa.planarLimit.transmittanceResidual).toBeLessThan(1e-9);
    expect(rcwa.totalReflectance).toBeCloseTo(tmm.reflectance, 9);
    expect(rcwa.totalTransmittance).toBeCloseTo(tmm.transmittance, 9);
    expect(rcwa.totalReflectance + rcwa.totalTransmittance).toBeCloseTo(1, 9);
    expect(rcwa.orders.filter((order) => order.order !== 0).every((order) => order.reflectedPower === 0 && order.transmittedPower === 0)).toBe(true);
  });

  it("keeps lossy planar stacks on the S-matrix path and validates absorption against TMM", () => {
    const spec = {
      id: "planar-rcwa-lossy-te",
      label: "Planar RCWA lossy TE",
      wavelengthM: 550e-9,
      periodM: 1e-6,
      angleRad: 0.08,
      polarization: "TE",
      harmonicCount: 5,
      incidentMedium: l4MaterialSamples.air,
      substrateMedium: l4MaterialSamples.air,
      layers: [
        { id: "absorber", label: "Absorber", material: l4MaterialSamples.chromiumLossy, thicknessM: 45e-9 },
        { id: "spacer", label: "Spacer", material: l4MaterialSamples.sio2, thicknessM: 70e-9 }
      ],
      tolerance: 1e-8
    } as const;
    const rcwa = runRigorousPlanarRcwaStack(spec);
    const tmm = runPlanarTmm({
      id: "planar-tmm-lossy-te",
      label: "Planar TMM lossy TE",
      wavelengthM: spec.wavelengthM,
      angleRad: spec.angleRad,
      polarization: spec.polarization,
      incidentMedium: spec.incidentMedium,
      substrateMedium: spec.substrateMedium,
      layers: spec.layers
    });

    expect(rcwa.totalAbsorbance).toBeGreaterThan(0);
    expect(rcwa.planarLimit.reflectanceResidual).toBeLessThan(1e-8);
    expect(rcwa.planarLimit.transmittanceResidual).toBeLessThan(1e-8);
    expect(rcwa.totalAbsorbance).toBeCloseTo(tmm.absorbance, 8);
  });
});
