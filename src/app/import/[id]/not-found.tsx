import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function ImportNotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-xl font-semibold">Nie znaleziono importu</h1>
      <p className="text-sm text-muted-foreground">
        Ten import nie istnieje albo adres jest nieprawidłowy.
      </p>
      <Link href="/import" className={buttonVariants()}>
        Wróć do importu
      </Link>
    </div>
  );
}
