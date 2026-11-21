import { DetailPage } from "@/components/transport/entity-pages";
export const dynamic="force-dynamic";
export default async function Page({params}:{ params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; page?: string }> }){const {id}=await params;return <DetailPage kind="carriers" id={id}/>;}
