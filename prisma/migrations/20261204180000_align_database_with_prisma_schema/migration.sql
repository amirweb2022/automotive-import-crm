-- AlterTable
ALTER TABLE "carrier_trip_case_assignments" RENAME CONSTRAINT "carrier_trip_vehicles_pkey" TO "carrier_trip_case_assignments_pkey";

-- AlterTable
ALTER TABLE "employee_sessions" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "employees" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "sea_voyage_case_assignments" RENAME CONSTRAINT "sea_voyage_vehicles_pkey" TO "sea_voyage_case_assignments_pkey";

-- RenameForeignKey
ALTER TABLE "carrier_trip_case_assignments" RENAME CONSTRAINT "carrier_trip_vehicles_actor_fkey" TO "carrier_trip_case_assignments_actor_id_fkey";

-- RenameForeignKey
ALTER TABLE "carrier_trip_case_assignments" RENAME CONSTRAINT "carrier_trip_vehicles_case_fkey" TO "carrier_trip_case_assignments_shipment_case_id_fkey";

-- RenameForeignKey
ALTER TABLE "carrier_trip_case_assignments" RENAME CONSTRAINT "carrier_trip_vehicles_trip_fkey" TO "carrier_trip_case_assignments_trip_id_fkey";

-- RenameForeignKey
ALTER TABLE "carrier_trips" RENAME CONSTRAINT "carrier_trips_carrier_fkey" TO "carrier_trips_carrier_id_fkey";

-- RenameForeignKey
ALTER TABLE "clearance_history" RENAME CONSTRAINT "clearance_history_actor_fkey" TO "clearance_history_actor_id_fkey";

-- RenameForeignKey
ALTER TABLE "clearance_history" RENAME CONSTRAINT "clearance_history_process_fkey" TO "clearance_history_clearance_process_id_fkey";

-- RenameForeignKey
ALTER TABLE "clearance_responsibility_history" RENAME CONSTRAINT "clearance_responsibility_history_actor_fkey" TO "clearance_responsibility_history_actor_id_fkey";

-- RenameForeignKey
ALTER TABLE "clearance_responsibility_history" RENAME CONSTRAINT "clearance_responsibility_history_case_fkey" TO "clearance_responsibility_history_shipment_case_id_fkey";

-- RenameForeignKey
ALTER TABLE "clearance_step_progress" RENAME CONSTRAINT "clearance_step_progress_definition_fkey" TO "clearance_step_progress_step_definition_id_fkey";

-- RenameForeignKey
ALTER TABLE "clearance_step_progress" RENAME CONSTRAINT "clearance_step_progress_employee_fkey" TO "clearance_step_progress_completed_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "clearance_step_progress" RENAME CONSTRAINT "clearance_step_progress_process_fkey" TO "clearance_step_progress_clearance_process_id_fkey";

-- RenameForeignKey
ALTER TABLE "record_deletions" RENAME CONSTRAINT "record_deletions_actor_fkey" TO "record_deletions_actor_id_fkey";

-- RenameForeignKey
ALTER TABLE "sea_voyage_case_assignments" RENAME CONSTRAINT "sea_voyage_vehicles_actor_fkey" TO "sea_voyage_case_assignments_actor_id_fkey";

-- RenameForeignKey
ALTER TABLE "sea_voyage_case_assignments" RENAME CONSTRAINT "sea_voyage_vehicles_case_fkey" TO "sea_voyage_case_assignments_shipment_case_id_fkey";

-- RenameForeignKey
ALTER TABLE "sea_voyage_case_assignments" RENAME CONSTRAINT "sea_voyage_vehicles_voyage_fkey" TO "sea_voyage_case_assignments_voyage_id_fkey";

-- RenameForeignKey
ALTER TABLE "shipment_eta_history" RENAME CONSTRAINT "shipment_eta_history_actor_fkey" TO "shipment_eta_history_actor_id_fkey";

-- RenameForeignKey
ALTER TABLE "shipment_eta_history" RENAME CONSTRAINT "shipment_eta_history_case_fkey" TO "shipment_eta_history_shipment_case_id_fkey";

-- RenameForeignKey
ALTER TABLE "shipment_parking_history" RENAME CONSTRAINT "shipment_parking_history_actor_fkey" TO "shipment_parking_history_actor_id_fkey";

-- RenameForeignKey
ALTER TABLE "shipment_parking_history" RENAME CONSTRAINT "shipment_parking_history_case_fkey" TO "shipment_parking_history_shipment_case_id_fkey";

-- RenameForeignKey
ALTER TABLE "shipment_status_history" RENAME CONSTRAINT "shipment_status_history_actor_fkey" TO "shipment_status_history_actor_id_fkey";

-- RenameForeignKey
ALTER TABLE "shipment_status_history" RENAME CONSTRAINT "shipment_status_history_case_fkey" TO "shipment_status_history_shipment_case_id_fkey";

-- RenameForeignKey
ALTER TABLE "transport_legs" RENAME CONSTRAINT "transport_legs_case_fkey" TO "transport_legs_shipment_case_id_fkey";

-- RenameForeignKey
ALTER TABLE "transport_legs" RENAME CONSTRAINT "transport_legs_road_assignment_fkey" TO "transport_legs_carrier_trip_assignment_id_fkey";

-- RenameForeignKey
ALTER TABLE "transport_legs" RENAME CONSTRAINT "transport_legs_sea_assignment_fkey" TO "transport_legs_sea_voyage_assignment_id_fkey";

-- RenameIndex
ALTER INDEX "carrier_trip_vehicles_case_active_idx" RENAME TO "carrier_trip_case_assignments_shipment_case_id_removed_at_idx";

-- RenameIndex
ALTER INDEX "carrier_trip_vehicles_trip_active_idx" RENAME TO "carrier_trip_case_assignments_trip_id_removed_at_idx";

-- RenameIndex
ALTER INDEX "carrier_trips_carrier_departure_idx" RENAME TO "carrier_trips_carrier_id_actual_departure_at_idx";

-- RenameIndex
ALTER INDEX "clearance_history_process_occurred_at_idx" RENAME TO "clearance_history_clearance_process_id_occurred_at_idx";

-- RenameIndex
ALTER INDEX "clearance_responsibility_history_case_time_idx" RENAME TO "clearance_responsibility_history_shipment_case_id_occurred__idx";

-- RenameIndex
ALTER INDEX "clearance_step_progress_process_definition_key" RENAME TO "clearance_step_progress_clearance_process_id_step_definitio_key";

-- RenameIndex
ALTER INDEX "clearance_step_progress_process_sort_order_idx" RENAME TO "clearance_step_progress_clearance_process_id_sort_order_idx";

-- RenameIndex
ALTER INDEX "sea_voyage_vehicles_case_active_idx" RENAME TO "sea_voyage_case_assignments_shipment_case_id_removed_at_idx";

-- RenameIndex
ALTER INDEX "sea_voyage_vehicles_voyage_active_idx" RENAME TO "sea_voyage_case_assignments_voyage_id_removed_at_idx";

-- RenameIndex
ALTER INDEX "shipment_eta_history_case_time_idx" RENAME TO "shipment_eta_history_shipment_case_id_occurred_at_idx";

-- RenameIndex
ALTER INDEX "shipment_parking_history_case_time_idx" RENAME TO "shipment_parking_history_shipment_case_id_occurred_at_idx";

-- RenameIndex
ALTER INDEX "shipment_status_history_case_time_idx" RENAME TO "shipment_status_history_shipment_case_id_occurred_at_idx";

-- RenameIndex
ALTER INDEX "transport_legs_case_active_idx" RENAME TO "transport_legs_shipment_case_id_ended_at_idx";

-- RenameIndex
ALTER INDEX "transport_legs_case_sequence_key" RENAME TO "transport_legs_shipment_case_id_sequence_key";

-- RenameIndex
ALTER INDEX "transport_legs_road_assignment_key" RENAME TO "transport_legs_carrier_trip_assignment_id_key";

-- RenameIndex
ALTER INDEX "transport_legs_sea_assignment_key" RENAME TO "transport_legs_sea_voyage_assignment_id_key";

-- RenameIndex
ALTER INDEX "vessel_shipment_case_assignments_shipment_case_id_arrived_at_id" RENAME TO "vessel_shipment_case_assignments_shipment_case_id_arrived_a_idx";

-- RenameIndex
ALTER INDEX "vessel_shipment_case_assignments_vessel_shipment_id_shipment_ca" RENAME TO "vessel_shipment_case_assignments_vessel_shipment_id_shipmen_key";

-- RenameIndex
ALTER INDEX "vessel_shipment_status_history_vessel_shipment_id_occurred_at_i" RENAME TO "vessel_shipment_status_history_vessel_shipment_id_occurred__idx";
