// Plantilla de test de componente/integración.
// Adapta imports y setup a Vitest/Jest del repo.

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { server } from "@/test/server";
import { InvoiceList } from "./InvoiceList";

describe("InvoiceList", () => {
  it("muestra loading y luego las facturas", async () => {
    server.use(
      http.get("/api/invoices", () =>
        HttpResponse.json([
          { id: "1", number: "F-001", totalCents: 1200 },
        ]),
      ),
    );

    render(<InvoiceList />);

    expect(
      screen.getByRole("status", { name: /cargando/i }),
    ).toBeInTheDocument();

    expect(await screen.findByText("F-001")).toBeInTheDocument();
  });

  it("muestra error y permite reintentar", async () => {
    let calls = 0;

    server.use(
      http.get("/api/invoices", () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(
              { message: "boom" },
              { status: 500 },
            )
          : HttpResponse.json([
              { id: "1", number: "F-001", totalCents: 1200 },
            ]);
      }),
    );

    render(<InvoiceList />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /no pudimos/i,
    );

    await userEvent.click(
      screen.getByRole("button", { name: /reintentar/i }),
    );

    expect(await screen.findByText("F-001")).toBeInTheDocument();
  });

  it("muestra empty state con CTA", async () => {
    server.use(
      http.get("/api/invoices", () => HttpResponse.json([])),
    );

    render(<InvoiceList />);

    expect(
      await screen.findByText(/aún no tienes facturas/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /crear factura/i }),
    ).toBeInTheDocument();
  });
});
