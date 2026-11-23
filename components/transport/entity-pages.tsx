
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

const labels: Record<string, string> = {
  RECEIVED_IN_DUBAI: "دریافت‌شده در دبی",
  LOADED_ON_VESSEL: "بارگیری روی شناور",
  AT_SEA: "در مسیر دریایی",
  UNLOADED_AT_LENGEH: "تخلیه‌شده در بندر لنگه",
  WAITING_FOR_CARRIER: "در انتظار حمل زمینی",
  IN_TRANSIT_TO_DESTINATION: "در مسیر مقصد",
  ARRIVED_BEHIND_FENCE: "رسیده پشت فنس",
  IN_CLEARANCE: "در حال ترخیص",
  CLEARED: "ترخیص‌شده",
  OPEN: "باز",
  CLOSED: "بسته",
};

const dt = (date: Date | string | null | undefined) =>
  date
    ? new Intl.DateTimeFormat("fa-IR", {
        dateStyle: "medium",
        timeZone: "Asia/Tehran",
      calendar: "persian",
      }).format(new Date(date))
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
  }>;
};

export async function ListPage({
  kind,
  searchParams,
}: ListPageProps) {
  await requireAuth();

  const params = await searchParams;

  const parsed = pageSchema.safeParse({
    q: params.q ?? "",
    page: params.page ?? 1,
    pageSize: 10,
  });

  const query = parsed.success
    ? parsed.data
    : { q: "", page: 1, pageSize: 10 };

  const result =
    kind === "cases"
      ? await transportService.listCases(
          query.q,
          query.page,
          query.pageSize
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
    <section className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:px-8" dir="rtl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">{config.title}</h1>
          <p className="mt-2 text-sm text-slate-600">
            مدیریت اطلاعات و سوابق عملیات حمل
          </p>
        </div>

        <Link className="inline-flex min-h-10 items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" href={config.href}>
          {config.new}
        </Link>
      </div>

      <Card>
      <form className="flex flex-col gap-3 sm:flex-row sm:items-end" method="get">
        <label className="grid flex-1 gap-2 text-sm font-medium text-slate-700" htmlFor="q">جست‌وجو
          <SearchInput
            id="q"
            name="q"
            defaultValue={query.q}
            placeholder="شناسه، شماره شاسی یا مقصد"
          />
        </label>

          <Button variant="secondary" type="submit">
            جست‌وجو
          </Button>
      </form>
      </Card>

      {result.items.length === 0 ? (
        <EmptyState title="موردی ثبت نشده است" description="برای شروع اطلاعات جدید ثبت کنید." action={<Link className="text-indigo-700 hover:underline" href={config.href}>{config.new}</Link>} />
      ) : (
        <Card className="p-0 sm:p-0"><Table>
            <thead>
              <TableRow>
                {kind === "cases" ? (
                  <>
                    <TableHead>شناسه</TableHead>
                    <TableHead>خودرو</TableHead>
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
                    <TableHead>خودروها</TableHead>
                  </>
                )}
              </TableRow>
            </thead>

            <TableBody>
              {result.items.map((row) => {
                if (kind === "cases" && isCaseRow(row)) return <TableRow key={row.id}><TableCell><Link className="font-semibold text-indigo-700 hover:underline" href={`/shipments/${row.id}`}>{row.vehicle.vin}</Link></TableCell><TableCell>{row.vehicle.manufacturer} {row.vehicle.model}</TableCell><TableCell><StatusBadge>{labels[row.status] ?? row.status}</StatusBadge></TableCell><TableCell><StatusBadge>{labels[row.lifecycle] ?? row.lifecycle}</StatusBadge></TableCell><TableCell>{dt(row.estimatedArrivalAt)}</TableCell></TableRow>;
                if (kind === "voyages" && isVoyageRow(row)) return <TableRow key={row.id}><TableCell><Link className="font-semibold text-indigo-700 hover:underline" href={`/voyages/${row.id}`}>{row.identifier}</Link></TableCell><TableCell>{row.vesselName}</TableCell><TableCell>{row.originPort} ← {row.destinationPort}</TableCell><TableCell>{dt(row.estimatedDepartureAt)}</TableCell><TableCell>{row._count.assignments.toLocaleString("fa-IR")}</TableCell></TableRow>;
                if (kind === "carriers" && isCarrierRow(row)) return <TableRow key={row.id}><TableCell><Link className="font-semibold text-indigo-700 hover:underline" href={`/carriers/${row.id}`}>{row.identifier}</Link></TableCell><TableCell dir="ltr">{row.registrationPlate}</TableCell><TableCell>{row.driverName}</TableCell><TableCell>{row.capacity.toLocaleString("fa-IR")}</TableCell><TableCell><StatusBadge tone={row.isActive ? "active" : "inactive"}>{row.isActive ? "فعال" : "غیرفعال"}</StatusBadge></TableCell></TableRow>;
                if (kind === "trips" && isTripRow(row)) return <TableRow key={row.id}><TableCell><Link className="font-semibold text-indigo-700 hover:underline" href={`/carrier-trips/${row.id}`}>{row.carrier.registrationPlate}</Link></TableCell><TableCell>{row.destination}</TableCell><TableCell>{dt(row.plannedDepartureAt)}</TableCell><TableCell>{row._count.assignments.toLocaleString("fa-IR")}</TableCell></TableRow>;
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
    </section>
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
      <section className="state-panel" dir="rtl">
        <h1>مورد پیدا نشد</h1>
        <Link href="/shipments">بازگشت</Link>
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
    <section className="vehicle-page" dir="rtl">
      <div className="page-heading">
        <div>
          <p className="eyebrow">
            <Link href="/carriers">
              بازگشت به فهرست
            </Link>
          </p>

          <h1>حامل {data.identifier}</h1>
        </div>
      </div>

      <article className="details-card">
        <h2>سفرهای ثبت‌شده</h2>

        {data.trips.length ? (
          data.trips.map((trip) => (
            <p key={trip.id}>
              <Link
                className="text-link"
                href={`/carrier-trips/${trip.id}`}
              >
                {trip.destination}
              </Link>
            </p>
          ))
        ) : (
          <p>سفری ثبت نشده است.</p>
        )}
      </article>
    </section>
  );
}

export function CreateForm({ kind }: { kind: Kind }) {
  const forms = {
    cases: { title: "ایجاد پرونده حمل", endpoint: "/api/shipment-cases", fields: [["vehicleId", "شناسه خودروی موردنظر"], ["estimatedArrivalAt", "تاریخ تخمینی رسیدن", "datetime-local"], ["clearanceResponsibility", "مسئول ترخیص (اختیاری)", "responsibility"], ["notes", "توضیحات", "textarea"]] },
    voyages: { title: "ایجاد سفر دریایی", endpoint: "/api/voyages", fields: [["identifier", "شناسه سفر"], ["vesselName", "نام شناور"], ["estimatedDepartureAt", "تاریخ تخمینی حرکت", "datetime-local"], ["estimatedArrivalAt", "تاریخ تخمینی رسیدن", "datetime-local"], ["notes", "توضیحات", "textarea"]] },
    carriers: { title: "ایجاد خودروبر", endpoint: "/api/carriers", fields: [["identifier", "شناسه خودروبر"], ["registrationPlate", "شماره پلاک"], ["driverName", "نام راننده"], ["driverPhone", "شماره تماس راننده"], ["capacity", "ظرفیت خودروبر"], ["notes", "توضیحات", "textarea"]] },
    trips: { title: "ایجاد سفر زمینی", endpoint: "/api/carrier-trips", fields: [["carrierId", "شناسه خودروبر"], ["destination", "مقصد", "select"], ["plannedDepartureAt", "تاریخ برنامه‌ریزی‌شده حرکت", "datetime-local"], ["estimatedArrivalAt", "تاریخ تخمینی رسیدن", "datetime-local"], ["notes", "توضیحات", "textarea"]] },
  } as const;
  return <CreateFormClient kind={kind} config={forms[kind]} />;
}
