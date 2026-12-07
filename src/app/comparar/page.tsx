import { Suspense } from "react";
import { ComparePage } from "@/components/compare-page";
import { Loading } from "@/components/ui/states";

export const metadata = { title: "Comparar sessões" };

export default function Page() {
  return (
    <Suspense fallback={<Loading label="Carregando comparação…" />}>
      <ComparePage />
    </Suspense>
  );
}
