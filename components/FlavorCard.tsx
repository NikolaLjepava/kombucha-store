import type { Flavor } from "@/types/flavor";
import Link from "next/link";

interface FlavorCardProps {
  flavor: Flavor;
}

export default function FlavorCard({ flavor }: FlavorCardProps) {
  return (
    <Link
      href={`/order/${flavor.id}`}
      className="block rounded-2xl p-8 transition-transform duration-200 hover:-translate-y-1 hover:shadow-lg"
      style={{ backgroundColor: flavor.color }}
    >
      <h2 className="mb-3 text-2xl font-semibold">{flavor.name}</h2>

      <p className="mb-6 text-sm text-gray-700">{flavor.description}</p>

      <span className="font-medium">Oddaj povpraševanje →</span>
    </Link>
  );
}
