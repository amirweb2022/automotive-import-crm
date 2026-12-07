import { beforeEach, describe, expect, it, vi } from "vitest";
const { withTransaction } = vi.hoisted(() => ({ withTransaction: vi.fn() }));
vi.mock("@/lib/db", () => ({ newId: vi.fn(() => "history-id"), withTransaction }));
import { VesselError, vesselService } from "./service";
const client = { query: vi.fn() };
function setup(count=2) {
  const cases=Array.from({length:count},(_,i)=>({id:`case-${i+1}`,status:"RECEIVED_IN_DUBAI",lifecycle:"OPEN"}));
  client.query.mockReset().mockImplementation(async (sql:string)=>{
    if(sql.includes("FROM vessel_shipments"))return{rowCount:1,rows:[{id:"vessel-1",identifier:"VES-1",status:"PREPARING"}]};
    if(sql.includes("FROM \"vessel_shipment_case_assignments\""))return{rowCount:cases.length,rows:cases};
    return{rowCount:count,rows:[]};
  });
  withTransaction.mockImplementation((work:(client:typeof client)=>Promise<unknown>)=>work(client));
  return{cases};
}
describe("vessel shipment status transaction",()=>{
  beforeEach(()=>vi.clearAllMocks());
  it("transitions a 56-case manifest and records each case history in the transaction",async()=>{
    const {cases}=setup(56);await expect(vesselService.changeStatus("vessel-1","LOADED_ON_VESSEL","employee-1")).resolves.toMatchObject({changed:56,changedCaseIds:cases.map(x=>x.id),skipped:[]});
    const sql=client.query.mock.calls.map(([text])=>String(text));
    expect(withTransaction).toHaveBeenCalledOnce();expect(sql.filter(x=>x.startsWith("UPDATE shipment_cases"))).toHaveLength(1);expect(sql.filter(x=>x.startsWith("INSERT INTO shipment_status_history"))).toHaveLength(56);expect(sql.some(x=>x.startsWith("UPDATE vessel_shipments"))).toBe(true);expect(sql.some(x=>x.startsWith("INSERT INTO vessel_shipment_status_history"))).toBe(true);
  });
  it("rejects an ineligible assigned case before changing statuses",async()=>{
    setup(1);client.query.mockReset().mockResolvedValueOnce({rows:[{id:"vessel-1",identifier:"VES-1",status:"PREPARING"}],rowCount:1}).mockResolvedValueOnce({rows:[{id:"case-1",status:"AT_SEA",lifecycle:"OPEN"}],rowCount:1});
    await expect(vesselService.changeStatus("vessel-1","LOADED_ON_VESSEL","employee-1")).rejects.toMatchObject({code:"INVALID_CASE_TRANSITION"} satisfies Partial<VesselError>);
    expect(client.query.mock.calls.some(([sql])=>String(sql).startsWith("UPDATE shipment_cases"))).toBe(false);
  });
  it("does not advance the vessel if writing case history fails",async()=>{
    setup(1);client.query.mockImplementation(async(sql:string)=>{if(sql.includes("FROM vessel_shipments"))return{rows:[{id:"vessel-1",identifier:"VES-1",status:"PREPARING"}],rowCount:1};if(sql.includes("FROM \"vessel_shipment_case_assignments\""))return{rows:[{id:"case-1",status:"RECEIVED_IN_DUBAI",lifecycle:"OPEN"}],rowCount:1};if(sql.startsWith("INSERT INTO shipment_status_history"))throw new Error("history insert failed");return{rows:[],rowCount:1};});
    await expect(vesselService.changeStatus("vessel-1","LOADED_ON_VESSEL","employee-1")).rejects.toThrow("history insert failed");
    expect(client.query.mock.calls.some(([sql])=>String(sql).startsWith("UPDATE vessel_shipments"))).toBe(false);
  });
  it("marks only transitioned cases as arrived",async()=>{
    setup(1);client.query.mockReset().mockImplementation(async(sql:string)=>{if(sql.includes("FROM vessel_shipments"))return{rows:[{id:"vessel-1",identifier:"VES-1",status:"AT_SEA"}],rowCount:1};if(sql.includes("FROM \"vessel_shipment_case_assignments\""))return{rows:[{id:"case-1",status:"AT_SEA",lifecycle:"OPEN"}],rowCount:1};return{rows:[],rowCount:1};});
    await vesselService.changeStatus("vessel-1","ARRIVED_AT_BANDAR_LENGEH","employee-1");
    expect(client.query.mock.calls.some(([sql])=>String(sql).startsWith("UPDATE vessel_shipment_case_assignments"))).toBe(true);
    expect(client.query.mock.calls.find(([sql])=>String(sql).startsWith("UPDATE shipment_cases"))?.[1]).toContain("QUEUED_FOR_UNLOADING");
  });
  it("rejects invalid vessel transitions without updating",async()=>{
    setup(0);await expect(vesselService.changeStatus("vessel-1","AT_SEA","employee-1")).rejects.toMatchObject({code:"INVALID_TRANSITION"} satisfies Partial<VesselError>);
    expect(client.query.mock.calls.some(([sql])=>String(sql).startsWith("UPDATE vessel_shipments"))).toBe(false);
  });
  it("updates and audits a part at any vessel status without touching assignments or statuses",async()=>{
    setup(0);
    client.query.mockReset().mockImplementation(async(sql:string)=>{
      if(sql.includes("FROM vessel_shipments"))return{rows:[{id:"vessel-1",partNumber:"34",status:"ARRIVED_AT_BANDAR_LENGEH"}],rowCount:1};
      if(sql.startsWith("UPDATE vessel_shipments"))return{rows:[{id:"vessel-1",partNumber:"35"}],rowCount:1};
      return{rows:[],rowCount:1};
    });
    await expect(vesselService.updatePart("vessel-1","۳۵","employee-1")).resolves.toMatchObject({partNumber:"35"});
    const sql=client.query.mock.calls.map(([text])=>String(text));
    expect(sql.some(text=>text.startsWith("INSERT INTO vessel_shipment_part_history"))).toBe(true);
    expect(sql.some(text=>text.startsWith("UPDATE shipment_cases"))).toBe(false);
    expect(sql.some(text=>text.startsWith("UPDATE vessel_shipment_case_assignments"))).toBe(false);
  });
  it("allows clearing a part and records the previous value",async()=>{
    setup(0);
    client.query.mockReset().mockImplementation(async(sql:string)=>{
      if(sql.includes("FROM vessel_shipments"))return{rows:[{id:"vessel-1",partNumber:"34",status:"ARRIVED_AT_BANDAR_LENGEH"}],rowCount:1};
      if(sql.startsWith("UPDATE vessel_shipments"))return{rows:[{id:"vessel-1",partNumber:null}],rowCount:1};
      return{rows:[],rowCount:1};
    });
    await expect(vesselService.updatePart("vessel-1",null,"employee-1")).resolves.toMatchObject({partNumber:null});
    const history=client.query.mock.calls.find(([text])=>String(text).startsWith("INSERT INTO vessel_shipment_part_history"));
    expect(history?.[1]).toContain("34");
    expect(history?.[1]).toContain(null);
  });
});
