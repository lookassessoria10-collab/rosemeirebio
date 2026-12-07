import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard";
import { Loading } from "@/components/ui/states";

export default function Page() {
  return (
    <Suspense fallback={<Loading label="Carregando painel…" />}>
      <Dashboard />
    </Suspense>
  );
}
