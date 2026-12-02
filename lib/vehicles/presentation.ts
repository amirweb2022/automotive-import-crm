import { shipmentStatusLabel } from "@/lib/transport/presentation";

export function formatManufacturingYear(year: number | null | undefined): string {
  return year == null ? "ثبت نشده" : String(year);
}

export function vehicleStatusLabel(status: string): string {
  return shipmentStatusLabel(status);
}
