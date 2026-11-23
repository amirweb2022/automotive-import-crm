"use client";
import { createContext, useContext, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
const TabsContext = createContext<{ value: string; setValue: (value: string) => void }>({ value: "", setValue: () => {} });
export function Tabs({ defaultValue, children }: { defaultValue: string; children: ReactNode }) { const [value, setValue] = useState(defaultValue); return <TabsContext.Provider value={{ value, setValue }}><div dir="rtl">{children}</div></TabsContext.Provider>; }
export function TabsList(props: ComponentProps<"div">) { return <div role="tablist" className="flex flex-wrap gap-1 border-b border-slate-200" {...props} />; }
export function TabsTrigger({ value, ...props }: ComponentProps<"button"> & { value: string }) { const tabs = useContext(TabsContext); return <button type="button" role="tab" aria-selected={tabs.value === value} onClick={() => tabs.setValue(value)} className="border-b-2 border-transparent px-4 py-2 text-sm text-slate-600 aria-selected:border-indigo-600 aria-selected:font-semibold aria-selected:text-indigo-700" {...props} />; }
export function TabsContent({ value, ...props }: ComponentProps<"div"> & { value: string }) { const tabs = useContext(TabsContext); return tabs.value === value ? <div role="tabpanel" className="pt-4 focus-visible:outline-none" {...props} /> : null; }
