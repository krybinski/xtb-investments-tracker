import { PWA_ICONS, renderAppIcon, type PwaIconName } from "@/lib/pwa/app-icon";

// PNG icons from the manifest (`src/app/manifest.ts`), generated at build time.
const isIconName = (name: string): name is PwaIconName => Object.hasOwn(PWA_ICONS, name);

export function generateStaticParams() {
  return Object.keys(PWA_ICONS).map((name) => ({ name }));
}

export async function GET(_request: Request, { params }: RouteContext<"/pwa-icons/[name]">) {
  const { name } = await params;
  if (!isIconName(name)) return new Response("Not found", { status: 404 });
  const { size, variant } = PWA_ICONS[name];
  return renderAppIcon(size, variant);
}
