import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-xl font-semibold">Nie znaleziono strony</h1>
      <p className="text-sm text-muted-foreground">Taki adres nie istnieje w tej aplikacji.</p>
      <Link href="/" className={buttonVariants()}>
        Wróć na pulpit
      </Link>
    </div>
  );
}
