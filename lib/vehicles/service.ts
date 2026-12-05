import { newId, withTransaction } from "@/lib/db";
import type { PoolClient } from "pg";
import { customerService } from "@/lib/customers/service";
import { CustomerError } from "@/lib/customers/service";
import { vehicleRepository } from "./repository";
import { nextTransportIdentifier } from "@/lib/transport/identifiers";
import type { VehicleInput, VehicleIntakeInput } from "./validation";
import { toVehicleListItemDTO } from "./dto";

export const vehicleService = {
  create(input: VehicleInput) { return vehicleRepository.create(input); },
  update(id: string, data: Parameters<typeof vehicleRepository.update>[1]) { return vehicleRepository.update(id, data); },
  async createWithin(tx: PoolClient, input: VehicleInput) {
    const { chassisSuffix, ...vehicleData } = input;
    const result = await tx.query(`INSERT INTO vehicles (id,identifier,vin,manufacturer,model,model_year,exterior_color,notes,updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now()) RETURNING id,identifier,vin,manufacturer,model,model_year AS "modelYear",exterior_color AS "exteriorColor",notes,created_at AS "createdAt",updated_at AS "updatedAt"`,
      [newId(), await nextTransportIdentifier(tx, "vehicle"), chassisSuffix, vehicleData.manufacturer ?? null, vehicleData.model ?? null, vehicleData.modelYear ?? null, vehicleData.exteriorColor ?? null, vehicleData.notes ?? null]);
    return result.rows[0];
  },
  async createIntake(input: VehicleIntakeInput, actorId: string) {
    const { customerId, newCustomer, createShipmentCase, estimatedArrivalAt, clearanceResponsibility, caseNotes, ...vehicleInput } = input;
    return withTransaction(async tx => {
      const customer = newCustomer
        ? await customerService.createWithin(tx, newCustomer)
        : customerId
          ? (await tx.query<{id:string}>("SELECT id FROM customers WHERE id=$1",[customerId])).rows[0]
          : null;
      if (customerId && !customer) throw new CustomerError("CUSTOMER_NOT_FOUND", "Customer not found", 404);

      const vehicle = await this.createWithin(tx, vehicleInput);
      if (customer) await tx.query("INSERT INTO vehicle_customer_relationships (id,vehicle_id,customer_id,created_by_id) VALUES ($1,$2,$3,$4)", [newId(),vehicle.id,customer.id,actorId]);

      let shipmentCaseId: string | null = null;
      if (createShipmentCase) {
        shipmentCaseId = newId();
        await tx.query(`INSERT INTO shipment_cases (id,identifier,vehicle_id,vehicle_assigned_by_id,status,estimated_arrival_at,clearance_responsibility,notes,updated_at)
          VALUES ($1,$2,$3,$4,'RECEIVED_IN_DUBAI',$5,$6,$7,now())`,
          [shipmentCaseId,await nextTransportIdentifier(tx,"shipmentCase"),vehicle.id,actorId,estimatedArrivalAt??null,clearanceResponsibility??null,caseNotes??null]);
        await tx.query(`INSERT INTO shipment_status_history (id,shipment_case_id,to_status,actor_id,reason) VALUES ($1,$2,'RECEIVED_IN_DUBAI',$3,$4)`,
          [newId(),shipmentCaseId,actorId,"Shipment case created during vehicle intake"]);
        if (clearanceResponsibility) await tx.query(`INSERT INTO clearance_responsibility_history (id,shipment_case_id,new_value,reason,actor_id) VALUES ($1,$2,$3,$4,$5)`,
          [newId(),shipmentCaseId,clearanceResponsibility,"Selected when case was created",actorId]);
      }
      return { ...vehicle, shipmentCaseId };
    });
  },
  get(id: string) {
    return vehicleRepository.findById(id);
  },
  async search(query: string, page: number, pageSize: number, from?: string, to?: string, filters:{vesselName?:string;partNumber?:string}={}) {
    const result = await vehicleRepository.search(query, page, pageSize, from, to, filters);
    return { ...result, items: result.items.map(toVehicleListItemDTO) };
  },
};
