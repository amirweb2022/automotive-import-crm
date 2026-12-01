DROP INDEX "sms_events_status_history_id_event_type_key";

CREATE UNIQUE INDEX "sms_events_status_history_id_event_type_vehicle_id_key"
ON "sms_events"("status_history_id", "event_type", "vehicle_id");
