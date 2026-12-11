import { CatalogGrid } from "@/components/CatalogGrid";

export default function ShowsPage() {
  return <CatalogGrid title="Shows" path="titles?type=show&sort=popular" />;
}
