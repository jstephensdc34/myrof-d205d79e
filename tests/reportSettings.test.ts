import { beforeEach, describe, expect, it, mock } from "bun:test";

let userId: string | null = "user-a";
let rows: Array<{ id: string; name: string; value: string; user_id: string | null }> = [];
let failure: string | null = null;
mock.module("../src/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: userId ? { user: { id: userId } } : null } }) },
    from: () => {
      const filters: Array<[string, unknown]> = [];
      let update: { value: string } | undefined;
      let inserted: typeof rows[number] | undefined;
      const result = () => {
        const matches = rows.filter(row => filters.every(([key, value]) => row[key as keyof typeof row] === value));
        if (update) matches.forEach(row => Object.assign(row, update));
        return { data: inserted ? [inserted] : matches, error: failure ? { message: failure } : null };
      };
      const query = {
        select: () => query,
        eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
        order: async () => result(),
        maybeSingle: async () => { const value = result(); return { ...value, data: value.data[0] ?? null }; },
        single: async () => { const value = result(); return { ...value, data: value.data[0] ?? null }; },
        update: (value: { value: string }) => { update = value; return query; },
        insert: (value: Omit<typeof rows[number], "id">) => { inserted = { ...value, id: `row-${rows.length}` }; rows.push(inserted); return query; },
      };
      return query;
    },
  },
}));
const { fetchSettings, updateSetting } = await import("../src/services/reportSettingsService");

beforeEach(() => {
  userId = "user-a";
  failure = null;
  rows = [
    { id: "legacy", name: "clinic_name", value: "Old shared clinic", user_id: null },
    { id: "a", name: "clinic_name", value: "Clinic A", user_id: "user-a" },
  ];
});

describe("private clinic settings", () => {
  it("loads only the signed-in clinic, never shared defaults", async () => {
    expect((await fetchSettings()).map(row => row.value)).toEqual(["Clinic A"]);
    userId = "user-b";
    expect(await fetchSettings()).toEqual([]);
  });
  it("saves a second clinic independently and reads both back after switching", async () => {
    userId = "user-b";
    await updateSetting("clinic_name", "Clinic B");
    expect((await fetchSettings())[0]?.value).toBe("Clinic B");
    userId = "user-a";
    expect((await fetchSettings())[0]?.value).toBe("Clinic A");
    expect(rows.find(row => row.id === "legacy")?.value).toBe("Old shared clinic");
  });
  it("refuses signed-out loading", async () => {
    userId = null;
    await expect(fetchSettings()).rejects.toThrow("Authentication required");
  });
  it("reports lookup failures instead of creating another setting", async () => {
    failure = "Database lookup failed";
    await expect(updateSetting("clinic_name", "Replacement")).rejects.toThrow(failure);
    expect(rows).toHaveLength(2);
  });
});