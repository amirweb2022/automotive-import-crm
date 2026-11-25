"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function CopyVinButton({ vin }: { vin: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(vin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }
  return <Button type="button" variant="secondary" size="sm" onClick={copy} aria-label="کپی شماره شاسی" title="کپی شماره شاسی">{copied ? "کپی شد" : "کپی شماره شاسی"}</Button>;
}
