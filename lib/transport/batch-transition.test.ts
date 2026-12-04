import { beforeEach, describe, expect, it, vi } from "vitest";
const { prisma, tx } = vi.hoisted(() => {
 const tx={ $queryRaw:vi.fn(), seaVoyageCaseAssignment:{findMany:vi.fn()}, shipmentCase:{findMany:vi.fn(),updateMany:vi.fn()}, shipmentStatusHistory:{createManyAndReturn:vi.fn()}, smsTemplate:{findFirst:vi.fn()}, smsEvent:{createMany:vi.fn()} };
 return {tx,prisma:{$transaction:vi.fn()}};
});
vi.mock("@/lib/prisma",()=>({prisma}));
import { transportService } from "./service";
describe("manifest status changes without SMS",()=>{
 beforeEach(()=>{
  vi.clearAllMocks(); prisma.$transaction.mockImplementation(async callback=>(callback as (arg:typeof tx)=>Promise<unknown>)(tx));
  tx.$queryRaw.mockImplementation(async strings=>strings[0].includes("sea_voyages")?[{actualDepartureAt:null,actualArrivalAt:null}]:["case-1","case-2"].map(id=>({id,status:"RECEIVED_IN_DUBAI",lifecycle:"OPEN",clearanceResponsibility:null})));
  tx.seaVoyageCaseAssignment.findMany.mockResolvedValue([{id:"a1",shipmentCaseId:"case-1"},{id:"a2",shipmentCaseId:"case-2"}]);
  tx.shipmentCase.updateMany.mockResolvedValue({count:2});
  tx.shipmentStatusHistory.createManyAndReturn.mockResolvedValue([{id:"h1",shipmentCaseId:"case-1"},{id:"h2",shipmentCaseId:"case-2"}]);
 });
 it("writes an individual history row for each assigned case and creates no SMS events",async()=>{
  await expect(transportService.recordVoyageLoading("voyage-1","employee-1")).resolves.toEqual({loadedCount:2});
  expect(tx.shipmentStatusHistory.createManyAndReturn).toHaveBeenCalledOnce();
  expect(tx.shipmentStatusHistory.createManyAndReturn.mock.calls[0][0].data).toHaveLength(2);
  expect(tx.smsEvent.createMany).not.toHaveBeenCalled();
  expect(tx.smsTemplate.findFirst).not.toHaveBeenCalled();
 });
});
