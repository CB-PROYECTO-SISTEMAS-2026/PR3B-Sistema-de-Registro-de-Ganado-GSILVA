"use client";
import { T } from "@/i18n/LanguageProvider";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";

export default function AnimalEditRedirectPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();

  useEffect(() => {
    if (params.id) {
      router.replace(`/animals/edit?id=${params.id}`);
    }
  }, [params.id, router]);

  return (
    <div className="px-6 py-8 text-sm text-muted-foreground">
      <T text="Redirigiendo..." />
    </div>
  );
}
