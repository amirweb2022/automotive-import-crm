import { ListPage } from "@/components/transport/entity-pages";
export const dynamic="force-dynamic";
export default function Page({searchParams}:{ params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; page?: string }> }){return <ListPage kind="carriers" searchParams={searchParams}/>;}

