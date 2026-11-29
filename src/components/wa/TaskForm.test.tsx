import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { TaskForm } from "./TaskForm";
import { useStore } from "@/lib/store";
import { makeSeed } from "@/lib/seed";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("TaskForm saves", () => {
  it("allows correction and saving after validation fails", async () => {
    const seed = makeSeed();
    const wedding = seed.weddings.find((w) => w.owner === "planner")!;
    const onOpenChange = vi.fn();
    const save = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(useStore, "getState").mockReturnValue({ ...useStore.getState(), upsertTask: save });
    render(<TaskForm open onOpenChange={onOpenChange} wedding={wedding}
      milestones={seed.milestones.filter((m) => m.weddingId === wedding.id)}
      tasks={[]} vendors={[]} />);

    fireEvent.click(screen.getByRole("button", { name: "Create task" }));
    expect(screen.getByText("Task name is required")).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Create task" })).not.toBeDisabled();

    fireEvent.change(screen.getByLabelText("Task name"), { target: { value: "Book venue" } });
    fireEvent.click(screen.getByRole("button", { name: "Create task" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ title: "Book venue", weddingId: wedding.id }));
  });
});
