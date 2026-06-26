import type { SolverObservable } from "../../validation/solverContracts";
import type { VectorRcwa2dOrderField } from "./vectorRcwa2dOrderFields";

export type VectorRcwa2dOrderKey = {
  m: number;
  n: number;
};

type OrderSide = "reflected" | "transmitted";
type FieldKind = "electric" | "magnetic";
type ComponentAxis = "x" | "y" | "z";
type ComponentPart = "re" | "im";

const componentAxes: Array<{ axis: ComponentAxis; index: 0 | 1 | 2 }> = [
  { axis: "x", index: 0 },
  { axis: "y", index: 1 },
  { axis: "z", index: 2 }
];

export function orderPowerObservableId(side: OrderSide, order: VectorRcwa2dOrderKey): string {
  return `${side}-order-m${order.m}-n${order.n}`;
}

export function orderFieldComponentObservables(
  side: OrderSide,
  orderKey: VectorRcwa2dOrderKey,
  order: VectorRcwa2dOrderField | undefined
): SolverObservable[] {
  return [
    ...fieldComponentObservables(side, orderKey, "electric", order?.electricField),
    ...fieldComponentObservables(side, orderKey, "magnetic", order?.magneticField)
  ];
}

function fieldComponentObservables(
  side: OrderSide,
  order: VectorRcwa2dOrderKey,
  fieldKind: FieldKind,
  field: VectorRcwa2dOrderField["electricField"] | undefined
): SolverObservable[] {
  return componentAxes.flatMap(({ axis, index }) => [
    componentObservable(side, order, fieldKind, axis, "re", field?.[index].re ?? 0),
    componentObservable(side, order, fieldKind, axis, "im", field?.[index].im ?? 0)
  ]);
}

function componentObservable(
  side: OrderSide,
  order: VectorRcwa2dOrderKey,
  fieldKind: FieldKind,
  axis: ComponentAxis,
  part: ComponentPart,
  value: number
): SolverObservable {
  return {
    id: `${orderPowerObservableId(side, order)}-${fieldKind}-field-${axis}-${part}`,
    label: `${capitalize(side)} order (${order.m}, ${order.n}) ${fieldKind} ${axis}.${part}`,
    kind: "complex-field",
    value,
    unit: "field-amplitude"
  };
}

function capitalize(value: string): string {
  return `${value[0]?.toUpperCase() ?? ""}${value.slice(1)}`;
}
