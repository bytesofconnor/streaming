export function QualityBadge({ quality }: { quality?: string | null }) {
  const label = quality?.trim();
  if (!label) return null;
  return (
    <span className="inline-flex w-fit items-center self-start rounded-full border border-[#8a7d6c] px-2 py-0.5 text-base leading-snug text-[#d7c4a3]">
      <span className="sr-only">Quality: </span>
      {label}
    </span>
  );
}
