import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CatalogGrid } from "@/components/CatalogGrid";

export default function NewPage() {
  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: "New arrivals" }]} />
      <CatalogGrid title="New arrivals" path="new?per_page=48" />
    </div>
  );
}
