import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dSourceProjection } from "./vectorRcwa2dSourceProjection";

const homogeneousLayer = {
  id: "vector-2d-source-projection-homogeneous",
  label: "Vector 2D source projection homogeneous",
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
  thicknessM: 80e-9,
  tolerance: 1e-10,
  admittanceTolerance: 1e-10
};

describe("2D vector RCWA physical source projection diagnostic", () => {
  it("projects a homogeneous Jones source into modal amplitudes and reconstructs E/H", () => {
    const diagnostic = diagnoseVectorRcwa2dSourceProjection({
      ...homogeneousLayer,
      incidentJones: {
        s: complex(0.8, 0.1),
        p: complex(0.25, -0.2)
      },
      sourceProjectionTolerance: 1e-9
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dSourceProjectionDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous");
    expect(diagnostic.incidentHarmonic.mx).toBe(0);
    expect(diagnostic.incidentHarmonic.my).toBe(0);
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.modalAmplitudes).toHaveLength(18);
    expect(diagnostic.incidentJonesPower).toBeGreaterThan(0);
    expect(diagnostic.incidentPowerFlux).toBeGreaterThan(0);
    expect(diagnostic.residuals.electricProjectionResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.magneticProjectionResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.combinedBoundaryProjectionResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.transversalityResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.incidentPowerFluxPositiveResidual).toBe(0);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
  });

  it("keeps patterned source projection diagnostic-only", () => {
    const diagnostic = diagnoseVectorRcwa2dSourceProjection({
      ...homogeneousLayer,
      id: "vector-2d-source-projection-patterned",
      label: "Vector 2D source projection patterned",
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
      maxIterations: 1000,
      incidentJones: {
        s: complex(1),
        p: complex(0.2, 0.1)
      },
      sourceProjectionTolerance: 1e-6
    });

    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated");
    expect(diagnostic.scalarHarmonicCount).toBe(1);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-240-patterned-order-fields");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned source projection remains diagnostic-only");
  });
});
