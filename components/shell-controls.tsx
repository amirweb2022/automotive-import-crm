"use client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast-provider";
export function ShellControls() { const router = useRouter(); const toast = useToast(); return <Button variant="secondary" size="sm" onClick={async () => { try { const response = await fetch("/api/auth/logout", { method: "POST" }); if (!response.ok) { toast.error("خروج از سامانه انجام نشد. دوباره تلاش کنید."); return; } router.replace("/login"); router.refresh(); } catch { toast.error("ارتباط با سامانه برقرار نشد. دوباره تلاش کنید."); } }}>خروج</Button>; }
