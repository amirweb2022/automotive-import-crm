"use client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
export function ShellControls() { const router = useRouter(); return <Button variant="secondary" size="sm" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/login"); router.refresh(); }}>خروج</Button>; }
