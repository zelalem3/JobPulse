import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "../../services/axios";
import ApplicationHistory from "./ApplicationHistory";

vi.mock("../../services/axios", () => ({
  default: { get: vi.fn() },
}));

describe("ApplicationHistory", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
  });

  it("shows the saved job description and the exact values JobPulse filled", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: [
          {
            id: 8,
            status: "submitted",
            source: "alert",
            created_at: "2026-12-14T12:00:00Z",
            job_snapshot: {
              title: "Backend Developer",
              company: "Example Company",
              description: "Build and maintain reliable APIs.",
            },
            filled_fields: [
              {
                label: "Cover letter",
                name: "cover_letter",
                value: "Hello Example Company, I am applying for Backend Developer.",
              },
            ],
          },
        ],
        next_page_url: null,
      },
    } as never);

    render(<ApplicationHistory />);

    await screen.findByText("Backend Developer");
    screen.getByText("Example Company");
    screen.getByText("Build and maintain reliable APIs.");
    const summary = screen.getByText(/inspect saved application details/i);
    screen.getByText(/cv files are not copied into this history/i);

    fireEvent.click(summary);
    expect(
      screen.getByText("Hello Example Company, I am applying for Backend Developer.")
    ).toBeInTheDocument();
  });
});
