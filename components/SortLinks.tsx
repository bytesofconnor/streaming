import Link from "next/link";

export function SortLinks({
  current,
  options,
}: {
  current: string;
  options: { id: string; href: string; label: string }[];
}) {
  return (
    <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
      {options.map((option) => {
        const selected = option.id === current;
        return (
          <Link
            key={option.id}
            href={option.href}
            aria-current={selected ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-base font-semibold ${
              selected ? "bg-[#f0b45a] text-[#1a140c]" : "border border-[#f6f1e7] text-[#f6f1e7]"
            }`}
          >
            {option.label}
          </Link>
        );
      })}
    </div>
  );
}
