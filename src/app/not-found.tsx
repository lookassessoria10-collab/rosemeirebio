import Link from "next/link";

export default function NotFound() {
  return (
    <div className="rounded-[26px] bg-surface p-8 text-center shadow-soft ring-1 ring-line/80">
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <p className="mt-2 text-muted">O endereço não existe neste aplicativo.</p>
      <Link href="/" className="mt-4 inline-flex min-h-11 items-center font-semibold text-brand underline">
        Ir para o painel
      </Link>
    </div>
  );
}
