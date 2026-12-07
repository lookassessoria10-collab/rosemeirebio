"use client";

import { useParams } from "next/navigation";
import { SessionPage } from "@/components/session-page";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <SessionPage key={id} id={id} />;
}
