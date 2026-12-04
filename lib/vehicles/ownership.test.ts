import { beforeEach, describe, expect, it, vi } from "vitest";
const { prisma, tx } = vi.hoisted(() => {
 const tx={ $queryRaw:vi.fn(), vehicleOwnershipHistory:{findFirst:vi.fn(),create:vi.fn()}, customer:{findUnique:vi.fn()} };
 return {tx,prisma:{$transaction:vi.fn()}};
});
vi.mock("@/lib/prisma",()=>({prisma}));
import { transferSchema, transferVehicleOwnership } from "./ownership";
describe("vehicle ownership history",()=>{
 beforeEach(()=>{vi.clearAllMocks();prisma.$transaction.mockImplementation(async callback=>(callback as (arg:typeof tx)=>Promise<unknown>)(tx));tx.$queryRaw.mockResolvedValue([{id:"vehicle-1"}]);tx.customer.findUnique.mockResolvedValue({id:"owner-2"});tx.vehicleOwnershipHistory.findFirst.mockResolvedValue({ownerId:"owner-1"});tx.vehicleOwnershipHistory.create.mockResolvedValue({id:"transfer-1"});});
 it("requires exactly one existing or new owner",()=>{
  expect(transferSchema.safeParse({effectiveAt:"2026-12-04"}).success).toBe(false);
  expect(transferSchema.safeParse({effectiveAt:"2026-12-04",ownerId:"owner-1",newOwner:{type:"INDIVIDUAL",displayName:"New owner"}}).success).toBe(false);
 });
 it("locks the vehicle and appends a transfer with the previous owner and actor",async()=>{
  await transferVehicleOwnership("vehicle-1","employee-1",{effectiveAt:"2026-12-04",ownerId:"owner-2"});
  expect(tx.$queryRaw).toHaveBeenCalledOnce();
  expect(tx.vehicleOwnershipHistory.create).toHaveBeenCalledWith({data:expect.objectContaining({vehicleId:"vehicle-1",ownerId:"owner-2",previousOwnerId:"owner-1",registeredById:"employee-1"})});
 });
});
