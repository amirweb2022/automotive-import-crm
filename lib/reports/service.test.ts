import { beforeEach, describe, expect, it, vi } from "vitest";
const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/lib/db", () => ({ query }));
import { appendAlertRows, reportsService } from "./service";
import { reportQuerySchema } from "./validation";
describe("reportsService PostgreSQL query contracts", () => {
  beforeEach(() => vi.clearAllMocks());
  it("counts vehicles and shipment cases separately and handles empty distribution", async () => {
    query.mockImplementation(async (sql:string) => {
      if(sql.includes("FROM vehicles"))return{rows:[{count:"3"}]};
      if(sql.includes("GROUP BY s.status"))return{rows:[]};
      if(sql.includes("estimated_arrival_at"))return{rows:[]};
      if(sql.includes("closed_at >="))return{rows:[{count:"0"}]};
      if(sql.includes("s.lifecycle='OPEN'"))return{rows:[{count:"1"}]};
      if(sql.includes("s.lifecycle='CLOSED'"))return{rows:[{count:"1"}]};
      return{rows:[{count:"2"}]};
    });
    const result=await reportsService.getOverview(reportQuerySchema.parse({}),new Date("2026-11-22T00:00:00Z"));
    expect(result.metrics).toMatchObject({vehicleCount:3,caseCount:2,openCaseCount:1,closedCaseCount:1});expect(result.distribution).toEqual([]);expect(result.overdue).toEqual([]);
  });
  it("filters sea report manifests to active assignments and returns page metadata", async()=>{
    query.mockResolvedValueOnce({rows:[]});const result=await reportsService.getSea(reportQuerySchema.parse({report:"sea"}));
    expect(query.mock.calls[0][0]).toContain("a.removed_at IS NULL");expect(result.pagination).toMatchObject({page:1,pageSize:25,hasMore:false,nextPage:null});
  });
  it("finds overdue manually managed shipments from case ETA", async()=>{
    query.mockImplementation(async(sql:string)=>{
      if(sql.includes("FROM vehicles"))return{rows:[{count:"1"}]};
      if(sql.includes("GROUP BY s.status"))return{rows:[{status:"IN_TRANSIT_TO_DESTINATION",count:"1"}]};
      if(sql.includes("estimated_arrival_at"))return{rows:[{id:"manual-case",status:"IN_TRANSIT_TO_DESTINATION",eta:new Date("2026-11-02T00:00:00Z")}]};
      if(sql.includes("closed_at >=")||sql.includes("s.lifecycle='CLOSED'"))return{rows:[{count:"0"}]};
      return{rows:[{count:"1"}]};
    });
    const result=await reportsService.getOverview(reportQuerySchema.parse({pageSize:1,carrierId:"CAR-1",voyageId:"VOY-1",destination:"Qeshm"}),new Date("2026-11-22T00:00:00Z"));
    expect(result.overdueCount).toBe(1);expect(result.overdue).toEqual([expect.objectContaining({shipmentCaseId:"manual-case",status:"IN_TRANSIT_TO_DESTINATION"})]);
  });
  it("counts and paginates delay alerts while excluding cases without alerts", async()=>{
    query.mockResolvedValueOnce({rows:[{id:"alert-case",status:"WAITING_FOR_CARRIER",clearanceResponsibility:null,estimatedArrivalAt:null,vehicle:{vin:"VIN-1",manufacturer:"A",model:"B"},last_history:{occurredAt:new Date("2026-11-10T00:00:00Z"),actor:{fullName:"Staff"}},clearance:null,sea:null,land:null}]});
    const result=await reportsService.getDelays(reportQuerySchema.parse({report:"delays",pageSize:1}),new Date("2026-11-22T00:00:00Z"));
    expect(result.items).toHaveLength(1);expect(result.pagination).toMatchObject({total:1,totalPages:1,hasMore:false});expect(result.paginationUnit).toBe("alerts");
  });
  it("paginates emitted alert rows rather than cases",()=>{
    const page:Array<{caseId:string;alert:string}>=[];const first=[{caseId:"same-case",alert:"stage"},{caseId:"same-case",alert:"arrival"}];const second=[{caseId:"next-case",alert:"clearance"}];let total=appendAlertRows(page,first,0,0,2);total=appendAlertRows(page,second,total,0,2);expect(page).toEqual(first);expect(total).toBe(3);
  });
  it("uses SQL cursor pagination and ordered case history for stage observations",async()=>{
    query.mockImplementation(async(sql:string)=>{
      if(sql.includes("count(*)::text total"))return{rows:[{total:"101"}]};
      if(sql.includes("jsonb_agg"))return{rows:[]};
      return{rows:[]};
    });
    await reportsService.getStages(reportQuerySchema.parse({report:"stages"}),new Date("2026-11-22T00:00:00Z"));
    expect(query.mock.calls.some(([sql])=>String(sql).includes("ORDER BY s.id LIMIT"))).toBe(true);
    expect(query.mock.calls.some(([sql])=>String(sql).includes("ORDER BY h.occurred_at,h.id"))).toBe(true);
  });
});
