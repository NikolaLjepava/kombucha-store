"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { OrderRequest } from "@/types/order";

interface OrderFormProps {
  flavorId: string;
}

export default function OrderForm({ flavorId }: OrderFormProps) {
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const order: OrderRequest = {
      flavorId,
      customerName: String(formData.get("customerName")).trim(),
      companyName: String(formData.get("companyName")).trim(),
      email: String(formData.get("email")).trim(),
      quantity: Number(formData.get("quantity")),
      notes: String(formData.get("notes")).trim(),
    };

    console.log("Order request:", order);

    setSubmitted(true);
  }

  const inputClass =
    "w-full rounded-lg border border-gray-300 px-4 py-3 outline-none transition-colors focus:border-green-700 focus:ring-1 focus:ring-green-700";

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-6">
      <div>
        <label htmlFor="customerName" className="mb-2 block font-medium">
          Ime in priimek *
        </label>

        <input
          id="customerName"
          name="customerName"
          type="text"
          placeholder="Vnesite ime in priimek"
          required
          maxLength={100}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="companyName" className="mb-2 block font-medium">
          Naziv podjetja ali lokala
        </label>

        <input
          id="companyName"
          name="companyName"
          type="text"
          placeholder="Vnesite naziv podjetja ali lokala"
          maxLength={150}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="email" className="mb-2 block font-medium">
          E-poštni naslov *
        </label>

        <input
          id="email"
          name="email"
          type="email"
          placeholder="ime@primer.si"
          required
          maxLength={254}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="quantity" className="mb-2 block font-medium">
          Količina (v litrih) *
        </label>

        <input
          id="quantity"
          name="quantity"
          type="number"
          placeholder="Npr. 20"
          min={1}
          step={1}
          required
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="notes" className="mb-2 block font-medium">
          Dodatne opombe
        </label>

        <textarea
          id="notes"
          name="notes"
          placeholder="Želeni datum dostave, posebne želje ..."
          rows={4}
          maxLength={1000}
          className={inputClass}
        />
      </div>

      <button
        type="submit"
        className="w-full cursor-pointer rounded-lg bg-[#294D36] px-8 py-4 font-medium text-white transition-colors hover:bg-green-900"
      >
        Pošlji povpraševanje
      </button>

      <p className="text-center text-sm text-gray-500">
        Po oddaji povpraševanja vas bomo kontaktirali glede potrditve naročila.
      </p>

      {submitted && (
        <p
          role="status"
          className="rounded-lg bg-gray-100 p-4 text-center text-gray-700"
        >
          Testna oddaja je uspela. Povpraševanje še ni bilo poslano.
        </p>
      )}
    </form>
  );
}
