interface OrderConfirmationProps {
  message: string;
}

export default function OrderConfirmation({ message }: OrderConfirmationProps) {
  return (
    <section
      role="status"
      className="rounded-2xl border border-green-200 bg-green-50 p-8 text-center"
    >
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#294D36] text-3xl text-white">
        <span aria-hidden="true">✓</span>
      </div>

      <h2 className="mb-4 text-2xl font-semibold text-[#294D36]">
        Povpraševanje uspešno oddano!
      </h2>

      <p className="leading-relaxed text-gray-700">{message}</p>
    </section>
  );
}
