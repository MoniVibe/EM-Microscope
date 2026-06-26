import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { l4MaterialSamples } from "../materials";
import {
  createVectorRcwa2dNearFieldResidualArtifact,
  diagnoseVectorRcwa2dNearField
} from "./vectorRcwa2dNearField";

const homogeneousExterior = {
  id: "vector-2d-near-field-exterior",
  label: "Vector 2D near-field exterior",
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
  id: "vector-2d-near-field-layer-a",
  label: "Vector 2D near-field layer A",
  thicknessM: 80e-9
};

const secondLayer = {
  ...homogeneousExterior,
  id: "vector-2d-near-field-layer-b",
  label: "Vector 2D near-field layer B",
  thicknessM: 40e-9
};

describe("2D vector RCWA near-field diagnostic", () => {
  it("emits homogeneous self-stack near-field samples and gate-ready residual metrics", () => {
    const spec = {
      id: "vector-2d-near-field-homogeneous-base",
      label: "Vector 2D near-field homogeneous base",
      leftExterior: homogeneousExterior,
      layers: [firstLayer, secondLayer],
      rightExterior: homogeneousExterior,
      incidentJones: {
        s: complex(0.8, 0.1),
        p: complex(0.25, -0.2)
      },
      sourceDrivenOrderFieldTolerance: 1e-9
    };
    const diagnostic = diagnoseVectorRcwa2dNearField({
      id: "vector-2d-near-field-homogeneous",
      label: "Vector 2D near-field homogeneous",
      spec,
      xSampleCount: 2,
      ySampleCount: 2,
      tolerance: 1e-9
    });
    const artifact = createVectorRcwa2dNearFieldResidualArtifact({
      id: "vector-2d-near-field-homogeneous-residual",
      label: "Vector 2D near-field homogeneous residual",
      spec,
      xSampleCount: 2,
      ySampleCount: 2,
      tolerance: 1e-9
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dNearFieldDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.stackKind).toBe("homogeneous-self-stack");
    expect(diagnostic.planes).toHaveLength(3);
    expect(diagnostic.planes.every((plane) => plane.spatialSamples.length === 4)).toBe(true);
    expect(diagnostic.residuals.maxElectricTransversalityResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.maxMagneticTransversalityResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.maxFiniteFieldResidual).toBe(0);
    expect(diagnostic.residuals.maxFluxConsistencyResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.outputOrderFieldResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
    expect(artifact.status).toBe("pass");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-2d-near-field-electric-transversality-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-2d-near-field-output-order-field-residual");
  });

  it("keeps patterned 2D vector near fields diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...firstLayer,
      id: "vector-2d-near-field-patterned",
      label: "Vector 2D near-field patterned",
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
    const diagnostic = diagnoseVectorRcwa2dNearField({
      id: "vector-2d-near-field-patterned-diagnostic",
      label: "Vector 2D near-field patterned diagnostic",
      spec: {
        id: "vector-2d-near-field-patterned-base",
        label: "Vector 2D near-field patterned base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior,
        incidentJones: {
          s: complex(1),
          p: complex(0.2, 0.1)
        },
        sourceDrivenOrderFieldTolerance: 1e-6
      },
      xSampleCount: 1,
      ySampleCount: 1,
      tolerance: 1e-6
    });

    expect(diagnostic.status).toBe("warning");
    expect(diagnostic.stackKind).toBe("patterned-or-truncated-stack");
    expect(diagnostic.residuals.outputOrderFieldResidual).toBeNull();
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned 2D vector near fields remain diagnostic-only");
  });

  it("emits TMM-backed near-field samples for homogeneous non-self planar stacks", () => {
    const exterior = {
      ...homogeneousExterior,
      inclusionMaterial: l4MaterialSamples.air,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 1,
      fillFactorY: 1
    };
    const film = {
      ...firstLayer,
      id: "vector-2d-near-field-sio2-film",
      label: "Vector 2D near-field SiO2 film",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2,
      fillFactorX: 1,
      fillFactorY: 1
    };
    const spec = {
      id: "vector-2d-near-field-planar-stack-base",
      label: "Vector 2D near-field planar stack base",
      leftExterior: exterior,
      layers: [film],
      rightExterior: exterior,
      incidentJones: {
        s: complex(0.8, 0.1),
        p: complex(0.25, -0.2)
      },
      sourceDrivenOrderFieldTolerance: 1e-8
    };
    const diagnostic = diagnoseVectorRcwa2dNearField({
      id: "vector-2d-near-field-planar-stack",
      label: "Vector 2D near-field planar stack",
      spec,
      xSampleCount: 2,
      ySampleCount: 2,
      tolerance: 1e-8
    });
    const artifact = createVectorRcwa2dNearFieldResidualArtifact({
      id: "vector-2d-near-field-planar-stack-residual",
      label: "Vector 2D near-field planar stack residual",
      spec,
      xSampleCount: 2,
      ySampleCount: 2,
      tolerance: 1e-8
    });

    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.method).toBe("planar-tmm-backed-homogeneous-stack-near-field-monitor");
    expect(diagnostic.stackKind).toBe("homogeneous-stack");
    expect(diagnostic.planarTmmReferenceHashes?.te).toMatch(/^[0-9a-f]+$/);
    expect(diagnostic.planarTmmReferenceHashes?.tm).toMatch(/^[0-9a-f]+$/);
    expect(diagnostic.residuals.maxElectricTransversalityResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.maxMagneticTransversalityResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.maxFiniteFieldResidual).toBe(0);
    expect(diagnostic.residuals.maxFluxConsistencyResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.outputOrderFieldResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.nonSelfStackProductionBlocker).toBe(0);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
    expect(artifact.status).toBe("pass");
    expect(artifact.metrics.map((metric) => metric.id)).not.toContain("vector-2d-near-field-nonself-stack-production-blocker");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-2d-near-field-output-order-field-residual");
  });

  it("fails closed for homogeneous non-self stacks until internal layer fields are reconstructed", () => {
    const nonSelfLayer = {
      ...firstLayer,
      id: "vector-2d-near-field-nonself-layer",
      label: "Vector 2D near-field non-self layer",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2,
      fillFactorX: 1,
      fillFactorY: 1
    };
    const diagnostic = diagnoseVectorRcwa2dNearField({
      id: "vector-2d-near-field-nonself-diagnostic",
      label: "Vector 2D near-field non-self diagnostic",
      spec: {
        id: "vector-2d-near-field-nonself-base",
        label: "Vector 2D near-field non-self base",
        leftExterior: homogeneousExterior,
        layers: [nonSelfLayer],
        rightExterior: homogeneousExterior,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        sourceDrivenOrderFieldTolerance: 1e-9
      },
      xSampleCount: 1,
      ySampleCount: 1,
      tolerance: 1e-9
    });
    const artifact = createVectorRcwa2dNearFieldResidualArtifact({
      id: "vector-2d-near-field-nonself-residual",
      label: "Vector 2D near-field non-self residual",
      spec: {
        id: "vector-2d-near-field-nonself-residual-base",
        label: "Vector 2D near-field non-self residual base",
        leftExterior: homogeneousExterior,
        layers: [nonSelfLayer],
        rightExterior: homogeneousExterior,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        sourceDrivenOrderFieldTolerance: 1e-9
      },
      xSampleCount: 1,
      ySampleCount: 1,
      tolerance: 1e-9
    });

    expect(diagnostic.status).toBe("warning");
    expect(diagnostic.stackKind).toBe("homogeneous-stack");
    expect(diagnostic.residuals.outputOrderFieldResidual).toBeNull();
    expect(diagnostic.residuals.nonSelfStackProductionBlocker).toBe(1);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
    expect(diagnostic.warnings.join(" ")).toContain("homogeneous non-self stacks");
    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-2d-near-field-nonself-stack-production-blocker");
  });
});
