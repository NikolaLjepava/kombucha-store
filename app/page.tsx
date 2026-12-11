import Hero from "@/components/Hero";
import FlavorGrid from "@/components/FlavorGrid";

export default function Home() {
  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <Hero />

      <section id="flavors" className="scroll-mt-8 py-16">
        <h2 className="mb-3 text-3xl font-semibold">Naši okusi</h2>

        <p className="mb-8 text-gray-600">
          Izberite okus kombuče in oddajte povpraševanje.
        </p>

        <FlavorGrid />
      </section>
    </main>
  );
}
