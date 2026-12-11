import { Suspense } from "react";
import { flavors } from "@/data/flavors";
import { notFound } from "next/navigation";
import OrderForm from "@/components/OrderForm";
import Link from "next/link";

interface OrderPageProps {
  params: Promise<{
    flavorId: string;
  }>;
}

export function generateStaticParams() {
  return flavors.map((flavor) => ({
    flavorId: flavor.id,
  }));
}

export default function OrderPage({ params }: OrderPageProps) {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link
        href="/#flavors"
        className="mb-6 inline-block text-sm text-gray-600 hover:text-green-800"
      >
        ← Nazaj na vse okuse
      </Link>

      <Suspense fallback={<OrderPageSkeleton />}>
        <OrderContent params={params} />
      </Suspense>
    </main>
  );
}

async function OrderContent({ params }: OrderPageProps) {
  const { flavorId } = await params;

  const flavor = flavors.find((item) => item.id === flavorId);

  if (!flavor) {
    notFound();
  }

  return (
    <>
      <section
        className="mb-10 rounded-2xl p-8"
        style={{ backgroundColor: flavor.color }}
      >
        <h1 className="mb-3 text-4xl font-bold">{flavor.name}</h1>

        <p className="text-gray-700">{flavor.description}</p>
      </section>

      <section>
        <h2 className="mb-3 text-2xl font-semibold">Oddajte povpraševanje</h2>

        <p className="text-gray-600">
          Izpolnite obrazec in kontaktirali vas bomo glede vašega naročila.
        </p>

        <OrderForm key={flavor.id} flavorId={flavor.id} />
      </section>
    </>
  );
}

function OrderPageSkeleton() {
  return (
    <div role="status" className="animate-pulse space-y-6">
      <span className="sr-only">Nalaganje vsebine ...</span>

      <div className="h-36 rounded-2xl bg-gray-100" />

      <div className="h-8 w-64 rounded bg-gray-100" />

      <div className="h-4 w-full rounded bg-gray-100" />

      <div className="space-y-4">
        <div className="h-12 rounded-lg bg-gray-100" />
        <div className="h-12 rounded-lg bg-gray-100" />
        <div className="h-12 rounded-lg bg-gray-100" />
      </div>
    </div>
  );
}
