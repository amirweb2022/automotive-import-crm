
import Link from "next/link";
import { CreateFormClient } from "@/components/transport/create-form-client";
import { requireAuth } from "@/lib/auth";
import { transportService } from "@/lib/transport/service";
import { pageSchema } from "@/lib/transport/validation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui/table";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { transportFormConfig } from "@/components/transport/form-config";
import { TransportCreateDialog } from "@/components/transport/transport-create-dialog";
import { RecordActions } from "@/components/ui/record-actions";
import { TransportEditDialog } from "@/components/transport/transport-edit-dialog";
import { destinationLabel, portLabel, transportStatusLabels } from "@/lib/transport/presentation";
import { requireFeature } from "@/lib/features-server";

type Kind = "cases" | "voyages" | "carriers" | "trips";
type CaseRow = Awaited<ReturnType<typeof transportService.listCases>>["items"][number];
type VoyageRow = Awaited<ReturnType<typeof transportService.listVoyages>>["items"][number];
type CarrierRow = Awaited<ReturnType<typeof transportService.listCarriers>>["items"][number];
type TripRow = Awaited<ReturnType<typeof transportService.listTrips>>["items"][number];

function isCaseRow(row: CaseRow | VoyageRow | CarrierRow | TripRow): row is CaseRow {
  return "vehicle" in row && "status" in row;
}

function isVoyageRow(row: CaseRow | VoyageRow | CarrierRow | TripRow): row is VoyageRow {
  return "vesselName" in row;
}

function isCarrierRow(row: CaseRow | VoyageRow | CarrierRow | TripRow): row is CarrierRow {
  return "registrationPlate" in row && "capacity" in row;
}

function isTripRow(row: CaseRow | VoyageRow | CarrierRow | TripRow): row is TripRow {
  return "carrier" in row && "destination" in row;
}

const dt = (date: Date | string | null | undefined) =>
  date
    ? new Intl.DateTimeFormat("fa-IR", {
        dateStyle: "medium",
        timeZone: "UTC",
      calendar: "persian",
      }).format(new Date(`${date instanceof Date ? date.toISOString().slice(0, 10) : date.slice(0, 10)}T12:00:00Z`))
    : "—";

const configs = {
  cases: {
    title: "پرونده‌های حمل",
    new: "پرونده جدید",
    href: "/shipments/new",
  },
  voyages: {
    title: "سفرهای دریایی",
    new: "سفر دریایی جدید",
    href: "/voyages/new",
  },
  carriers: {
    title: "حامل‌ها",
    new: "حامل جدید",
    href: "/carriers/new",
  },
  trips: {
    title: "سفرهای زمینی",
    new: "سفر زمینی جدید",
    href: "/carrier-trips/new",
  },
} as const;

type ListPageProps = {
  kind: Kind;
  searchParams: Promise<{
    q?: string;
    page?: string;
    vesselName?:string;
    partNumber?:string;
  }>;
};

export async function ListPage({
  kind,
  searchParams,
}: ListPageProps) {
  const actor = await requireAuth();
  if (kind === "voyages") requireFeature("seaVoyages");
  if (kind === "carriers") requireFeature("carriers");
  if (kind === "trips") { requireFeature("landTrips"); requireFeature("carriers"); }

  const params = await searchParams;

  const parsed = pageSchema.safeParse({
    q: params.q ?? "",
    page: params.page ?? 1,
    pageSize: 10,
    vesselName:params.vesselName??undefined,
    partNumber:params.partNumber??undefined,
  });

  const query = parsed.success
    ? parsed.data
    : { q: "", page: 1, pageSize: 10 };

  const result =
    kind === "cases"
      ? await transportService.listCases(
          query.q,
          query.page,
          query.pageSize,
          {vesselName:query.vesselName,partNumber:query.partNumber}
        )
      : kind === "voyages"
        ? await transportService.listVoyages(
            query.q,
            query.page,
            query.pageSize
          )
        : kind === "carriers"
          ? await transportService.listCarriers(
              query.q,
              query.page,
              query.pageSize
            )
          : await transportService.listTrips(
              query.q,
              query.page,
              query.pageSize
            );

  const config = configs[kind];

  return (
    <PageContainer>
      <PageHeader title={config.title} description="مدیریت اطلاعات و سوابق عملیات حمل" actions={<TransportCreateDialog kind={kind} label={config.new} />} />

      <Card>
      <form className="flex flex-col gap-3 sm:flex-row sm:items-end" method="get">
        <label className="grid flex-1 gap-2 text-sm font-medium text-slate-700" htmlFor="q">جست‌وجو
          <SearchInput
            id="q"
            name="q"
            defaultValue={query.q}
            placeholder={kind === "cases" ? "شناسه پرونده یا شماره شاسی" : kind === "voyages" ? "شناسه سفر یا نام شناور" : kind === "carriers" ? "شناسه حامل، پلاک یا نام راننده" : "مقصد یا پلاک حامل"}
          />
        </label>
        {kind === "cases" && <><label className="grid gap-2 text-sm font-medium text-slate-700">نام کشتی<input name="vesselName" defaultValue={query.vesselName??""} className="min-h-11 rounded-xl border border-slate-300 px-3"/></label><label className="grid gap-2 text-sm font-medium text-slate-700">پارت<input name="partNumber" inputMode="numeric" defaultValue={query.partNumber??""} className="min-h-11 rounded-xl border border-slate-300 px-3"/></label></>}

          <Button variant="secondary" type="submit">
            جست‌وجو
          </Button>
      </form>
      </Card>

      {result.items.length === 0 ? (
        <EmptyState title="موردی ثبت نشده است" description="برای شروع اطلاعات جدید ثبت کنید." action={<TransportCreateDialog kind={kind} label={config.new} />} />
      ) : (
        <Card className="p-0 sm:p-0"><Table>
            <thead>
              <TableRow>
                {kind === "cases" ? (
                  <>
                    <TableHead>شماره شاسی خودروها</TableHead>
                    <TableHead>خودروها (سازنده و مدل)</TableHead>
                    <TableHead>نام کشتی</TableHead>
                    <TableHead>پارت</TableHead>
                    <TableHead>وضعیت</TableHead>
                    <TableHead>چرخه پرونده</TableHead>
                    <TableHead>برآورد رسیدن</TableHead>
                  </>
                ) : kind === "voyages" ? (
                  <>
                    <TableHead>شناسه سفر</TableHead>
                    <TableHead>شناور</TableHead>
                    <TableHead>مبدأ ← مقصد</TableHead>
                    <TableHead>تاریخ حرکت</TableHead>
                    <TableHead>تعداد خودرو</TableHead>
                  </>
                ) : kind === "carriers" ? (
                  <>
                    <TableHead>شناسه</TableHead>
                    <TableHead>پلاک</TableHead>
                    <TableHead>راننده</TableHead>
                    <TableHead>ظرفیت</TableHead>
                    <TableHead>وضعیت</TableHead>
                  </>
                ) : (
                  <>
                    <TableHead>حامل</TableHead>
                    <TableHead>مقصد</TableHead>
                    <TableHead>حرکت برنامه‌ریزی‌شده</TableHead>
                    <TableHead>تعداد خودرو</TableHead>
                  </>
                )}
                <TableHead>عملیات</TableHead>
              </TableRow>
            </thead>

            <TableBody>
              {result.items.map((row) => {
                if (kind === "cases" && isCaseRow(row)) return <TableRow key={row.id}><TableCell><Link className="font-semibold text-indigo-700 hover:underline" href={`/shipments/${row.id}`}><bdi>{row.identifier}</bdi></Link></TableCell><TableCell><bdi>{row.vehicle.identifier} · {row.vehicle.vin}</bdi> · {row.vehicle.manufacturer ?? ""} {row.vehicle.model ?? ""}</TableCell><TableCell>{row.vesselName ?? "تعیین نشده"}</TableCell><TableCell>{row.partNumber ? `پارت ${BigInt(row.partNumber).toLocaleString("fa-IR")}` : "تعیین نشده"}</TableCell><TableCell><StatusBadge>{transportStatusLabels[row.status] ?? row.status}</StatusBadge></TableCell><TableCell><StatusBadge>{transportStatusLabels[row.lifecycle] ?? row.lifecycle}</StatusBadge></TableCell><TableCell>{dt(row.estimatedArrivalAt)}</TableCell><TableCell><RecordActions recordId={row.id} editHref={`/shipments/${row.id}`} canDelete={actor.role === "ADMIN"} disabledReason="سوابق عملیاتی پرونده باید حفظ شوند."/></TableCell></TableRow>;
                if (kind === "voyages" && isVoyageRow(row)) return <TableRow key={row.id}><TableCell><Link className="font-semibold text-indigo-700 hover:underline" href={`/voyages/${row.id}`}>{row.identifier}</Link></TableCell><TableCell>{row.vesselName}</TableCell><TableCell>{portLabel(row.originPort)} ← {portLabel(row.destinationPort)}</TableCell><TableCell>{dt(row.estimatedDepartureAt)}</TableCell><TableCell>{row.vehicleCount.toLocaleString("fa-IR")}</TableCell><TableCell><RecordActions recordId={row.id} editAction={<TransportEditDialog kind="voyages" record={row}/>} deleteKind="voyages" canDelete={actor.role === "ADMIN"}/></TableCell></TableRow>;
                if (kind === "carriers" && isCarrierRow(row)) return <TableRow key={row.id}><TableCell><Link className="font-semibold text-indigo-700 hover:underline" href={`/carriers/${row.id}`}>{row.identifier}</Link></TableCell><TableCell dir="ltr">{row.registrationPlate}</TableCell><TableCell>{row.driverName}</TableCell><TableCell>{row.capacity.toLocaleString("fa-IR")}</TableCell><TableCell><StatusBadge tone={row.isActive ? "active" : "inactive"}>{row.isActive ? "فعال" : "غیرفعال"}</StatusBadge></TableCell><TableCell><RecordActions recordId={row.id} editAction={<TransportEditDialog kind="carriers" record={row}/>} deleteKind="carriers" canDelete={actor.role === "ADMIN"}/></TableCell></TableRow>;
                if (kind === "trips" && isTripRow(row)) return <TableRow key={row.id}><TableCell><Link className="font-semibold text-indigo-700 hover:underline" href={`/carrier-trips/${row.id}`}>{row.carrier.registrationPlate}</Link></TableCell><TableCell>{destinationLabel(row.destination)}</TableCell><TableCell>{dt(row.plannedDepartureAt)}</TableCell><TableCell>{row.vehicleCount.toLocaleString("fa-IR")}</TableCell><TableCell><RecordActions recordId={row.id} editAction={<TransportEditDialog kind="trips" record={row}/>} deleteKind="trips" canDelete={actor.role === "ADMIN"}/></TableCell></TableRow>;
                return null;
              })}
            </TableBody>
        </Table></Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
        <span>
          صفحه {query.page.toLocaleString("fa-IR")} از{" "}
          {result.totalPages.toLocaleString("fa-IR")}
        </span>

        <div>
          {query.page > 1 && (
            <Link
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
              href={`?q=${encodeURIComponent(query.q)}&page=${query.page - 1}`}
            >
              قبلی
            </Link>
          )}

          {query.page < result.totalPages && (
            <Link
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
              href={`?q=${encodeURIComponent(query.q)}&page=${query.page + 1}`}
            >
              بعدی
            </Link>
          )}
        </div>
      </div>
    </PageContainer>
  );
}

type DetailPageProps = {
  kind: Kind;
  id: string;
};

export async function DetailPage({
  kind,
  id,
}: DetailPageProps) {
  await requireAuth();
  if (kind === "voyages") requireFeature("seaVoyages");
  if (kind === "carriers") requireFeature("carriers");
  if (kind === "trips") { requireFeature("landTrips"); requireFeature("carriers"); }

  const data =
    kind === "cases"
      ? await transportService.getCase(id)
      : kind === "voyages"
        ? await transportService.getVoyage(id)
        : kind === "carriers"
          ? await transportService.getCarrier(id)
          : await transportService.getTrip(id);

  if (!data) {
    return (
      <section className="mx-auto grid w-full max-w-xl gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm" dir="rtl">
        <h1 className="text-xl font-bold text-slate-900">مورد پیدا نشد</h1>
        <Link className="font-semibold text-indigo-700 hover:underline" href="/shipments">بازگشت</Link>
      </section>
    );
  }

  if (
    kind === "cases" ||
    kind === "voyages" ||
    kind === "trips"
  ) {
    const { TransportDetails } = await import(
      "@/components/transport/transport-details"
    );

    return (
      <TransportDetails
        kind={kind}
        initial={JSON.parse(JSON.stringify(data))}
      />
    );
  }

  if (!("trips" in data)) return null;

  return (
    <PageContainer>
      <PageHeader title={`حامل ${data.identifier}`} actions={<Link className="text-sm font-semibold text-indigo-700 hover:underline" href="/carriers">بازگشت به فهرست</Link>} />

      <article className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-base font-bold text-slate-900">سفرهای ثبت‌شده</h2>

        {data.trips.length ? (
          data.trips.map((trip) => (
            <p key={trip.id}>
              <Link
                className="font-semibold text-indigo-700 hover:underline"
                href={`/carrier-trips/${trip.id}`}
              >
                {destinationLabel(trip.destination)}
              </Link>
            </p>
          ))
        ) : (
          <p>سفری ثبت نشده است.</p>
        )}
      </article>
    </PageContainer>
  );
}

export async function CreateForm({ kind, initialCaseSelection = [] }: { kind: Kind; initialCaseSelection?: import("@/components/transport/case-multi-selector").CaseOption[] }) {
  await requireAuth();
  if (kind === "voyages") requireFeature("seaVoyages");
  if (kind === "carriers") requireFeature("carriers");
  if (kind === "trips") { requireFeature("landTrips"); requireFeature("carriers"); }
  return <CreateFormClient kind={kind} config={transportFormConfig[kind]} initialCaseSelection={initialCaseSelection} />;
}
