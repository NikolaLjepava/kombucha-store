import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-24 text-center">
      <p className="mb-4 text-6xl font-bold text-green-800">404</p>

      <h1 className="mb-4 text-3xl font-semibold">Stran ni bila najdena</h1>

      <p className="mb-8 text-gray-600">Stran, ki jo iščete, ne obstaja.</p>

      <Link
        href="/"
        className="inline-block rounded-full bg-[#294D36] px-8 py-3 font-medium text-white hover:bg-green-900"
      >
        Nazaj na domačo stran
      </Link>
    </main>
  );
}
