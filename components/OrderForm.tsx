"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import type {
  OrderRequest,
  OrderResponse,
  OrderValidationError,
} from "@/types/order";

interface OrderFormProps {
  flavorId: string;
}

type SubmissionStatus = "idle" | "submitting" | "success" | "error";

export default function OrderForm({ flavorId }: OrderFormProps) {
  const [status, setStatus] = useState<SubmissionStatus>("idle");

  const [message, setMessage] = useState("");

  const [errors, setErrors] = useState<OrderValidationError[]>([]);

  const submissionLock = useRef(false);

  const isSubmitting = status === "submitting";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submissionLock.current) {
      return;
    }

    submissionLock.current = true;

    const formData = new FormData(event.currentTarget);

    const order: OrderRequest = {
      flavorId,
      customerName: String(formData.get("customerName")).trim(),
      companyName: String(formData.get("companyName")).trim(),
      email: String(formData.get("email")).trim(),
      quantity: Number(formData.get("quantity")),
      notes: String(formData.get("notes")).trim(),
    };

    setStatus("submitting");
    setMessage("");
    setErrors([]);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(order),
      });

      const result: OrderResponse = await response.json();

      if (!response.ok || !result.success) {
        setStatus("error");
        setMessage(result.message);

        if (!result.success) {
          setErrors(result.errors ?? []);
        }

        return;
      }

      setStatus("success");
      setMessage(result.message);
    } catch {
      setStatus("error");
      setMessage("Prišlo je do napake. Prosimo, poskusite znova.");
    } finally {
      submissionLock.current = false;
    }
  }

  function getFieldError(field: string) {
    return errors.find((error) => error.field === field)?.message;
  }

  const inputClass =
    "w-full rounded-lg border border-gray-300 px-4 py-3 outline-none transition-colors focus:border-green-700 focus:ring-1 focus:ring-green-700 disabled:bg-gray-100";

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-6">
      <fieldset disabled={isSubmitting} className="space-y-6">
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
            aria-invalid={Boolean(getFieldError("customerName"))}
          />

          {getFieldError("customerName") && (
            <p className="mt-1 text-sm text-red-600">
              {getFieldError("customerName")}
            </p>
          )}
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
            aria-invalid={Boolean(getFieldError("companyName"))}
          />

          {getFieldError("companyName") && (
            <p className="mt-1 text-sm text-red-600">
              {getFieldError("companyName")}
            </p>
          )}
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
            aria-invalid={Boolean(getFieldError("email"))}
          />

          {getFieldError("email") && (
            <p className="mt-1 text-sm text-red-600">
              {getFieldError("email")}
            </p>
          )}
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
            max={10000}
            step={1}
            required
            className={inputClass}
            aria-invalid={Boolean(getFieldError("quantity"))}
          />

          {getFieldError("quantity") && (
            <p className="mt-1 text-sm text-red-600">
              {getFieldError("quantity")}
            </p>
          )}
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
            aria-invalid={Boolean(getFieldError("notes"))}
          />

          {getFieldError("notes") && (
            <p className="mt-1 text-sm text-red-600">
              {getFieldError("notes")}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full cursor-pointer rounded-lg bg-[#294D36] px-8 py-4 font-medium text-white transition-colors hover:bg-green-900 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Pošiljanje ..." : "Pošlji povpraševanje"}
        </button>
      </fieldset>

      <p className="text-center text-sm text-gray-500">
        Po oddaji povpraševanja vas bomo kontaktirali glede potrditve naročila.
      </p>

      {status === "success" && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 p-4 text-green-800"
        >
          {message}
        </div>
      )}

      {status === "error" && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800"
        >
          <p>{message}</p>

          {errors
            .filter(
              (error) =>
                ![
                  "customerName",
                  "companyName",
                  "email",
                  "quantity",
                  "notes",
                ].includes(error.field),
            )
            .map((error, index) => (
              <p key={index} className="mt-1 text-sm">
                {error.message}
              </p>
            ))}
        </div>
      )}
    </form>
  );
}
