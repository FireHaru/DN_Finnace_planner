// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MoneyInput } from "./MoneyInput";

describe("MoneyInput", () => {
  it("formats entered VND while reporting the formatted value", () => {
    const onValueChange = vi.fn();
    render(<MoneyInput aria-label="Số tiền" value="" onValueChange={onValueChange} />);

    fireEvent.change(screen.getByRole("textbox", { name: "Số tiền" }), { target: { value: "1234567" } });

    expect(onValueChange).toHaveBeenCalledWith("1.234.567");
  });
});
