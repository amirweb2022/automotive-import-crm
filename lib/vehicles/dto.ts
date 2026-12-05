export type VehicleEditDTO = {
  id: string;
  manufacturer: string | null;
  model: string | null;
  modelYear: number | null;
  exteriorColor: string | null;
  notes: string | null;
};

export type VehicleListItemDTO = VehicleEditDTO & { vin: string; vesselName: string | null; partNumber: string | null };

export type FinancialAmountDTO = { amount: string };

export function toVehicleListItemDTO(vehicle: VehicleListItemDTO): VehicleListItemDTO {
  return {
    id: vehicle.id,
    vin: vehicle.vin,
    manufacturer: vehicle.manufacturer,
    model: vehicle.model,
    modelYear: vehicle.modelYear,
    exteriorColor: vehicle.exteriorColor,
    notes: vehicle.notes,
    vesselName: vehicle.vesselName,
    partNumber: vehicle.partNumber,
  };
}

export function toFinancialAmountDTO(value: { amount: { toString(): string } }): FinancialAmountDTO {
  return { amount: value.amount.toString() };
}
