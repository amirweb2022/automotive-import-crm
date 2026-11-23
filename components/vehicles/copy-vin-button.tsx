"use client";

import { useState } from "react";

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
  return <button type="button" className="copy-vin-button" onClick={copy} aria-label="کپی شماره شاسی" title="کپی شماره شاسی">{copied ? "کپی شد" : "کپی VIN"}</button>;
}
