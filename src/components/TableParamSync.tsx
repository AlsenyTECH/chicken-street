"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useStreetChickenStore } from "@/lib/store";

export default function TableParamSync() {
  const searchParams = useSearchParams();
  const { setTableFromUrl } = useStreetChickenStore();

  useEffect(() => {
    const rawTable = searchParams.get("table");
    if (rawTable) {
      const parsed = parseInt(rawTable, 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        setTableFromUrl(parsed);
      }
    }
  }, [searchParams, setTableFromUrl]);

  return null;
}
