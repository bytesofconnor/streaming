import { CatalogGrid } from "@/components/CatalogGrid";

export default function MoviesPage() {
  return <CatalogGrid title="Movies" path="titles?type=movie&sort=popular" />;
}
