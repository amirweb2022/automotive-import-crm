import { newId, query } from "@/lib/db";

export type CostCategory = {id:string;name:string;isActive:boolean;sortOrder:number;createdAt:Date;updatedAt:Date};
const columns=`id,name,is_active AS "isActive",sort_order AS "sortOrder",created_at AS "createdAt",updated_at AS "updatedAt"`;
export const costCategoryService={
  async list(includeInactive:boolean){const result=await query<CostCategory>(`SELECT ${columns} FROM cost_categories ${includeInactive?"":"WHERE is_active=true"} ORDER BY sort_order ASC,name ASC`);return result.rows;},
  async create(input:{name:string;isActive?:boolean;sortOrder?:number}){const result=await query<CostCategory>(`INSERT INTO cost_categories (id,name,is_active,sort_order,updated_at) VALUES ($1,$2,$3,$4,now()) RETURNING ${columns}`,[newId(),input.name,input.isActive??true,input.sortOrder??0]);return result.rows[0];},
  async update(id:string,input:{name:string;isActive?:boolean;sortOrder?:number}){const result=await query<CostCategory>(`UPDATE cost_categories SET name=$2,is_active=$3,sort_order=$4,updated_at=now() WHERE id=$1 RETURNING ${columns}`,[id,input.name,input.isActive??true,input.sortOrder??0]);if(!result.rowCount)throw Object.assign(new Error("Cost category not found"),{code:"NOT_FOUND"});return result.rows[0];},
};
