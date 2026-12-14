import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import BrowserExtensionInstallCard from "./BrowserExtensionInstallCard";

describe("BrowserExtensionInstallCard", () => {
  it("shows manual installation steps and the source archive", () => {
    render(<BrowserExtensionInstallCard />);

    const instructions = screen.getByText(/not published in the browser stores yet/i);
    expect(instructions.parentElement).toHaveAttribute("hidden");

    fireEvent.click(screen.getByRole("button", { name: "Install extension" }));
    expect(instructions.parentElement).not.toHaveAttribute("hidden");
    expect(screen.getByText(/not published in the browser stores yet/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Download the JobPulse source ZIP" })
    ).toHaveAttribute(
      "href",
      "https://github.com/zelalem3/JobPulse/archive/refs/heads/main.zip"
    );
    expect(screen.getByText("brave://extensions")).toBeInTheDocument();
  });
});
