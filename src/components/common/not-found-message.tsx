import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

interface NotFoundMessageProps {
  title: string;
  text: string;
  /** Where the way back leads. */
  href: string;
  action: string;
}

export function NotFoundMessage({ title, text, href, action }: NotFoundMessageProps) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
      <Link href={href} className={buttonVariants()}>
        {action}
      </Link>
    </div>
  );
}
