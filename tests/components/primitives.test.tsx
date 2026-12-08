import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Button, ModalDialog, StatePanel } from "@/components/ui/primitives";

describe("Accessible UI primitives", () => {
  it("renders a native button with accessible click handling", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Start GPS Run</Button>);
    const btn = screen.getByRole("button", { name: "Start GPS Run" });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("closes ModalDialog when Escape key is pressed", () => {
    const onClose = vi.fn();
    render(
      <ModalDialog open onClose={onClose} title="Exercise Instructions">
        <p>Keep knees aligned over mid-foot.</p>
      </ModalDialog>
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("announces error StatePanel with alert role and next action", () => {
    render(
      <StatePanel
        kind="error"
        title="Could not load dashboard"
        message="Check your network connection and retry."
        action={<Button>Retry</Button>}
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load dashboard");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
