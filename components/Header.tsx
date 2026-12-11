import Link from "next/link";

export default function Header() {
  return (
    <header className="border-b border-gray-200">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link href="/" className="text-xl font-bold">
          Kombuča
        </Link>

        <Link
          href="/#flavors"
          className="text-sm font-medium hover:text-green-700"
        >
          Naši okusi
        </Link>
      </nav>
    </header>
  );
}
