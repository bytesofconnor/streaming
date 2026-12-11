export function QualityBadge({ quality }: { quality?: string | null }) {
  const label = quality?.trim();
  if (!label) return null;
  return (
    <span className="inline-flex min-h-11 items-center rounded-full bg-[#f6f1e7] px-3 text-base font-semibold text-[#1a140c]">
      Quality {label}
    </span>
  );
}
