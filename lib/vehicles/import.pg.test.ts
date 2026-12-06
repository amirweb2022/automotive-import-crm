import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { query, client, db, state } = vi.hoisted(() => {
  const client={query:vi.fn()};
  const state={status:"PREVIEWED",existingVehicle:false,failVehicleInsert:false,totalRows:1,hash:"",vesselShipmentId:"vessel-1" as string|null,requestedPartNumber:null as string|null};
  const query=vi.fn();
  const db={newId:vi.fn(()=>"generated-id"),query:vi.fn(),withTransaction:vi.fn(async (work:(client:typeof client)=>Promise<unknown>)=>{
    await client.query("BEGIN");try{const result=await work(client);await client.query("COMMIT");return result;}catch(error){await client.query("ROLLBACK");throw error;}
  })};
  db.query=query;
  return {query,client,db,state};
});
vi.mock("@/lib/db",()=>db);
import { confirmImport } from "./excel";

const validData={chassisSuffix:"004352",manufacturer:"Honda",model:"Accord",modelYear:2020,exteriorColor:null,notes:null};
const rows=(records:unknown[]=[])=>({rows:records,rowCount:records.length});
const batch=()=>({id:"batch-1",filename:"cars.xlsx",vesselName:"Test vessel",costCurrency:null,requestedPartNumber:state.requestedPartNumber,vesselShipmentId:state.vesselShipmentId,uploadedById:"employee-1",createdAt:new Date(),confirmedAt:null,processingStartedAt:null,totalRows:state.totalRows,importedRows:0,skippedRows:0,failedRows:0,rejectedRows:0,status:state.status,previewTokenHash:state.hash});

describe("PostgreSQL Excel import workflow",()=>{
  beforeEach(()=>{
    vi.clearAllMocks();state.status="PREVIEWED";state.existingVehicle=false;state.failVehicleInsert=false;state.totalRows=1;state.vesselShipmentId="vessel-1";state.requestedPartNumber=null;
    state.hash=createHash("sha256").update("token").digest("hex");
    query.mockImplementation(async(sql:string)=>{
      if(sql.includes("FROM vehicle_import_batches WHERE id=$1 AND uploaded_by_id=$2"))return rows([batch()]);
      if(sql.includes("UPDATE vehicle_import_batches SET status='PROCESSING'"))return rows([{id:"batch-1"}]);
      if(sql.includes("UPDATE vehicle_import_batches SET imported_rows="))return rows([{id:"batch-1"}]);
      if(sql.includes("FROM vehicle_import_rows WHERE batch_id=$1 AND outcome='PENDING'"))return rows([{id:"row-1",excelRowNumber:2,vin:"004352",vehicleData:validData,importData:null,classification:"VALID",outcome:"PENDING"}]);
      if(sql.includes("SELECT id FROM vehicles WHERE vin=$1"))return state.existingVehicle?rows([{id:"existing-vehicle"}]):rows();
      return rows();
    });
    client.query.mockImplementation(async(sql:string)=>{
      if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return rows();
      if(sql.includes("INSERT INTO identifier_counters"))return rows([{value:"1"}]);
      if(sql.includes("UPDATE vehicle_import_rows SET outcome='PROCESSING'"))return rows([{id:"row-1"}]);
      if(sql.includes("UPDATE vehicle_import_rows SET outcome='IMPORTED'"))return rows([{id:"row-1"}]);
      if(sql.includes("UPDATE vehicle_import_batches SET imported_rows="))return rows([{id:"batch-1"}]);
      if(sql.includes("SELECT id FROM vehicles WHERE vin=$1 LIMIT 1"))return state.existingVehicle?rows([{id:"existing-vehicle"}]):rows();
      if(sql.includes("INSERT INTO vehicles")){if(state.failVehicleInsert)throw Object.assign(new Error("unique conflict"),{code:"23505"});return rows([{id:"vehicle-1",identifier:"VEH-000001",vin:"004352",manufacturer:"Honda",model:"Accord",modelYear:2020,exteriorColor:null,notes:null,createdAt:new Date(),updatedAt:new Date()}]);}
      if(sql.includes("SELECT outcome,classification,count(*)"))return rows(state.totalRows===2?[{outcome:"IMPORTED",classification:"VALID",count:"1"},{outcome:"REJECTED",classification:"DUPLICATE_IN_FILE",count:"1"}]:[{outcome:"IMPORTED",classification:"VALID",count:"1"}]);
      return rows();
    });
  });

  it("returns a completed batch receipt without claiming it again",async()=>{
    state.status="COMPLETED";
    await expect(confirmImport("batch-1","token","employee-1")).resolves.toMatchObject({alreadyProcessed:true,imported:0,rejected:0});
    expect(query).toHaveBeenCalledTimes(1);
  });

  it("rejects an invalid preview token before any claim or writes",async()=>{
    await expect(confirmImport("batch-1","wrong-token","employee-1")).rejects.toMatchObject({code:"PREVIEW_TOKEN_INVALID"});
    expect(query).toHaveBeenCalledTimes(1);
  });

  it("imports a row inside its own PostgreSQL transaction and finalizes its batch",async()=>{
    await expect(confirmImport("batch-1","token","employee-1")).resolves.toMatchObject({imported:1,rejected:0,failed:0});
    const statements=client.query.mock.calls.map(([sql])=>String(sql));
    expect(statements).toContain("BEGIN");
    expect(statements.some(sql=>sql.includes("pg_advisory_xact_lock"))).toBe(false);
    expect(statements.some(sql=>sql.includes("UPDATE vehicle_import_rows SET outcome='IMPORTED'"))).toBe(true);
    expect(statements).toContain("COMMIT");
    expect(client.query).not.toHaveBeenCalledWith("ROLLBACK");
  });

  it("creates a vessel shipment with the staged part and records its initial audit entry",async()=>{
    state.vesselShipmentId=null;
    state.requestedPartNumber="34";
    client.query.mockImplementation(async(sql:string)=>{
      if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return rows();
      if(sql.includes("INSERT INTO identifier_counters"))return rows([{value:"1"}]);
      if(sql.includes("SELECT outcome,classification,count(*)"))return rows([{outcome:"IMPORTED",classification:"VALID",count:"1"}]);
      if(sql.includes("INSERT INTO vehicles"))return rows([{id:"vehicle-1",identifier:"VEH-000001",vin:"004352",manufacturer:"Honda",model:"Accord",modelYear:2020,exteriorColor:null,notes:null,createdAt:new Date(),updatedAt:new Date()}]);
      return rows([{id:"row-1"}]);
    });
    await expect(confirmImport("batch-1","token","employee-1")).resolves.toMatchObject({imported:1});
    const statements=client.query.mock.calls.map(([sql])=>String(sql));
    const vesselInsert=client.query.mock.calls.find(([sql])=>String(sql).includes("INSERT INTO vessel_shipments"));
    const auditInsert=client.query.mock.calls.find(([sql])=>String(sql).includes("INSERT INTO vessel_shipment_part_history"));
    expect(vesselInsert?.[1]).toEqual(["generated-id","VES-000001","Test vessel","34","employee-1"]);
    expect(auditInsert?.[1]).toEqual(["generated-id","generated-id","34","employee-1"]);
    expect(statements.some(sql=>sql.includes("requested_part_number=NULL"))).toBe(true);
  });

  it("imports a chassis value that already exists from a previous batch",async()=>{
    state.existingVehicle=true;
    await expect(confirmImport("batch-1","token","employee-1")).resolves.toMatchObject({imported:1,skipped:0,rejected:0});
    expect(client.query.mock.calls.some(([sql])=>String(sql).includes("INSERT INTO vehicles"))).toBe(true);
    expect(client.query.mock.calls.some(([sql])=>String(sql).includes("SELECT id FROM vehicles WHERE vin"))).toBe(false);
    expect(client.query.mock.calls.some(([sql])=>String(sql).includes("pg_advisory_xact_lock"))).toBe(false);
  });

  it("finalizes later in-batch duplicates as skipped rows",async()=>{
    state.totalRows=2;
    await expect(confirmImport("batch-1","token","employee-1")).resolves.toMatchObject({imported:1,skipped:1,failed:0,rejected:1});
    expect(client.query.mock.calls.some(([sql])=>String(sql).includes("classification='DUPLICATE_IN_FILE'"))).toBe(true);
  });

  it("rolls a failed row transaction back and leaves the batch recoverable",async()=>{
    state.failVehicleInsert=true;
    await expect(confirmImport("batch-1","token","employee-1")).rejects.toMatchObject({code:"23505"});
    expect(client.query).toHaveBeenCalledWith("ROLLBACK");
    expect(query.mock.calls.some(([sql])=>String(sql).includes("processing_started_at='epoch'"))).toBe(true);
  });
});
