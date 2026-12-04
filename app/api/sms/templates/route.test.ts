import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/auth",()=>({getCurrentEmployee:vi.fn()}));
vi.mock("@/lib/prisma",()=>({prisma:{smsTemplate:{findMany:vi.fn()}}}));
import {getCurrentEmployee} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {POST} from "./route";
import {PATCH} from "./[id]/route";
describe("disabled SMS template management",()=>{
 beforeEach(()=>vi.resetAllMocks());
 it("rejects unauthenticated template changes",async()=>{
  vi.mocked(getCurrentEmployee).mockResolvedValue(null as never);
  const response=await POST(); expect(response.status).toBe(401);
 });
 it("does not allow creating or activating templates for any staff role",async()=>{
  vi.mocked(getCurrentEmployee).mockResolvedValue({role:"ADMIN"} as never);
  const post=await POST(); const patch=await PATCH();
  expect(post.status).toBe(410); expect(patch.status).toBe(410);
  expect(prisma.smsTemplate.findMany).not.toHaveBeenCalled();
 });
});
