import { beforeEach, describe, expect, it, vi } from "vitest";
import { useStore } from "./store";
import { makeSeed } from "./seed";

const services = vi.hoisted(() => ({
  saveTask: vi.fn(),
  deleteTask: vi.fn(),
  saveMilestone: vi.fn(),
  updateWedding: vi.fn(),
}));
vi.mock("./taskService", () => ({
  saveSupabaseTask: services.saveTask,
  deleteSupabaseTask: services.deleteTask,
}));
vi.mock("./milestoneService", () => ({ saveSupabaseMilestone: services.saveMilestone }));
vi.mock("./weddingService", () => ({ updateSupabaseWedding: services.updateWedding }));

const account = {
  id: "planner-a",
  role: "planner" as const,
  name: "Cloud Planner",
  email: "planner@example.com",
};
const initial = useStore.getInitialState();
const demo = makeSeed();
const planner = demo.weddings.find((w) => w.owner === "planner")!;
const cloud = {
  wedding: { ...planner, id: "cloud-wedding", coupleNames: "Cloud private names" },
  milestones: [
    {
      id: "cloud-milestone",
      weddingId: "cloud-wedding",
      title: "Venue",
      description: "",
      targetDate: "2027-01-01",
    },
  ],
  tasks: [
    {
      ...demo.tasks[0],
      id: "cloud-task",
      weddingId: "cloud-wedding",
      milestoneId: "cloud-milestone",
      dependsOn: [],
    },
  ],
};

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  useStore.setState({ ...initial, ...demo, ready: true }, true);
});

function enterCloud() {
  useStore.getState().setSupabaseSession(account);
  useStore.getState().loadPlannerWeddings([cloud]);
}

describe("planner cloud and demo isolation", () => {
  it("replaces demo records, preserves couple selection, and persists only the demo snapshot", () => {
    enterCloud();
    expect(useStore.getState().weddings).toEqual([cloud.wedding]);
    expect(useStore.getState().coupleWeddingId).toBeNull();
    expect(localStorage.getItem("samanvay-demo-v1")).not.toContain("Cloud private names");
    useStore.getState().setSupabaseSession(null);
    expect(useStore.getState().weddings).toEqual(demo.weddings);
    expect(useStore.getState().coupleWeddingId).toBe(demo.coupleWeddingId);
  });

  it("clears cloud records on account changes and replaces an empty portfolio", () => {
    enterCloud();
    useStore.getState().setSupabaseSession({ ...account, id: "planner-b" });
    expect(useStore.getState().weddings).toEqual([]);
    useStore.getState().loadPlannerWeddings([]);
    expect(useStore.getState().tasks).toEqual([]);
  });

  it("keeps demo writes local", async () => {
    const task = demo.tasks[0];
    await useStore.getState().upsertTask({ ...task, title: "Local change" });
    expect(services.saveTask).not.toHaveBeenCalled();
    expect(useStore.getState().tasks.find((t) => t.id === task.id)?.title).toBe("Local change");
  });

  it("retains saved state after rejected cloud writes", async () => {
    enterCloud();
    services.saveTask.mockRejectedValue(new Error("Permission denied"));
    await expect(
      useStore.getState().upsertTask({ ...cloud.tasks[0], title: "Unsaved" }),
    ).rejects.toThrow("Permission denied");
    expect(useStore.getState().tasks).toEqual(cloud.tasks);
    services.saveMilestone.mockRejectedValue(new Error("Offline"));
    await expect(
      useStore.getState().upsertMilestone({ ...cloud.milestones[0], title: "Unsaved" }),
    ).rejects.toThrow("Offline");
    expect(useStore.getState().milestones).toEqual(cloud.milestones);
  });

  it("rejects unloaded weddings and cross-wedding task references before saving", async () => {
    enterCloud();
    await expect(
      useStore.getState().upsertTask({ ...cloud.tasks[0], weddingId: "unrelated" }),
    ).rejects.toThrow("not loaded");
    await expect(
      useStore.getState().upsertTask({ ...cloud.tasks[0], dependsOn: ["unrelated-task"] }),
    ).rejects.toThrow("Dependencies");
    expect(services.saveTask).not.toHaveBeenCalled();
  });

  it("does not commit a late save to a different account's workspace", async () => {
    enterCloud();
    let finish!: () => void;
    services.saveTask.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const pending = useStore.getState().upsertTask({ ...cloud.tasks[0], title: "Late" });
    useStore.getState().setSupabaseSession({ ...account, id: "planner-b" });
    finish();
    await expect(pending).rejects.toThrow("Account changed");
    expect(useStore.getState().tasks).toEqual([]);
  });
});
