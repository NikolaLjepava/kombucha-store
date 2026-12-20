"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { usePathname } from "next/navigation";
import type {
  OrderRequest,
  OrderResponse,
  OrderValidationError,
} from "@/types/order";
import {
  MIN_ORDER_QUANTITY,
  MAX_ORDER_QUANTITY,
} from "@/constants/order.constants";
import { IDEMPOTENCY_HEADER } from "@/constants/security.constants";
import OrderConfirmation from "@/components/OrderConfirmation";

interface OrderFormProps {
  flavorId: string;
}

type SubmissionStatus = "idle" | "submitting" | "success" | "error";

export default function OrderForm({ flavorId }: OrderFormProps) {
  const pathname = usePathname();

  const [status, setStatus] = useState<SubmissionStatus>("idle");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<OrderValidationError[]>([]);

  const submissionLock = useRef(false);

  const activeRequest = useRef<AbortController | null>(null);

  const submissionIdentity = useRef<{
    payload: string;
    key: string;
  } | null>(null);

  const isSubmitting = status === "submitting";

  useEffect(() => {
    return () => {
      activeRequest.current?.abort();
      activeRequest.current = null;
      submissionLock.current = false;
      submissionIdentity.current = null;

      setStatus("idle");
      setMessage("");
      setErrors([]);
    };
  }, [pathname]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submissionLock.current || status === "success") {
      return;
    }

    submissionLock.current = true;

    const controller = new AbortController();
    activeRequest.current = controller;

    const formData = new FormData(event.currentTarget);

    const order: OrderRequest = {
      flavorId,
      customerName: String(formData.get("customerName")).trim(),
      companyName: String(formData.get("companyName")).trim(),
      email: String(formData.get("email")).trim(),
      quantity: Number(formData.get("quantity")),
      notes: String(formData.get("notes")).trim(),
    };

    const payload = {
      ...order,
      website: String(formData.get("website") ?? ""),
    };

    setStatus("submitting");
    setMessage("");
    setErrors([]);

    try {
      const serializedPayload = JSON.stringify(payload);

      if (
        !submissionIdentity.current ||
        submissionIdentity.current.payload !== serializedPayload
      ) {
        submissionIdentity.current = {
          payload: serializedPayload,
          key: crypto.randomUUID(),
        };
      }

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [IDEMPOTENCY_HEADER]: submissionIdentity.current.key,
        },
        body: serializedPayload,
        signal: controller.signal,
      });

      const result: OrderResponse = await response.json();

      if (controller.signal.aborted) {
        return;
      }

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
      if (controller.signal.aborted) {
        return;
      }

      setStatus("error");
      setMessage("Prišlo je do napake. Prosimo, poskusite znova.");
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        submissionLock.current = false;
      }
    }
  }

  function getFieldError(field: string) {
    return errors.find((error) => error.field === field)?.message;
  }

  const inputClass =
    "w-full rounded-lg border border-gray-300 px-4 py-3 outline-none transition-colors focus:border-green-700 focus:ring-1 focus:ring-green-700 disabled:bg-gray-100";

  if (status === "success") {
    return <OrderConfirmation message={message} />;
  }

  return (
    <section>
      <h2 className="mb-3 text-2xl font-semibold">Oddajte povpraševanje</h2>

      <p className="text-gray-600">
        Izpolnite obrazec in kontaktirali vas bomo glede vašega naročila.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-6">
        <fieldset disabled={isSubmitting} className="space-y-6">
          <div className="hidden" aria-hidden="true">
            <label htmlFor="website">Spletna stran</label>

            <input
              id="website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
            />
          </div>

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
              min={MIN_ORDER_QUANTITY}
              max={MAX_ORDER_QUANTITY}
              step={1}
              required
              className={inputClass}
              aria-invalid={Boolean(getFieldError("quantity"))}
              aria-describedby="quantity-hint"
            />

            <p id="quantity-hint" className="mt-1 text-sm text-gray-500">
              Količina naročila: od {MIN_ORDER_QUANTITY} do {MAX_ORDER_QUANTITY}{" "}
              L.
            </p>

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
          Po oddaji povpraševanja vas bomo kontaktirali glede potrditve
          naročila.
        </p>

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
    </section>
  );
}
