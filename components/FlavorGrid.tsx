import { flavors } from "@/data/flavors";
import FlavorCard from "@/components/FlavorCard";

export default function FlavorGrid() {
  return (
    <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {flavors.map((flavor) => (
        <FlavorCard key={flavor.id} flavor={flavor} />
      ))}
    </section>
  );
}
