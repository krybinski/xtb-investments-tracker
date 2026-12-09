import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatDateTime } from "@/lib/format";
import { getLastImports } from "@/lib/import/service";

/** How far the data in the database reaches, so the next export starts no later than where the previous one ended. */
export async function LastImports() {
  const last = await getLastImports();
  if (last.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dane w bazie</CardTitle>
        <CardDescription>
          Kolejny eksport zacznij od daty końcowej poniżej lub wcześniej. Zakresy mogą się nakładać,
          a rekordy, które już są w bazie, zostaną pominięte. Luka w danych zafałszowałaby saldo
          gotówki i wartość portfela.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {last.map((item) => (
            <li key={item.accountNo} className="flex flex-wrap justify-between gap-2 py-2">
              <span>
                <span className="font-medium">{item.product}</span>{" "}
                <span className="text-muted-foreground">({item.accountNo})</span>
              </span>
              <span>
                dane do {formatDate(item.dateTo)}
                <span className="text-muted-foreground">
                  {" "}
                  · wycena z {formatDateTime(item.exportedAt)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
