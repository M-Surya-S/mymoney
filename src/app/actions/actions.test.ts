import { describe, expect, it } from "vitest";

// proxy.ts meneruskan semua Server Action tanpa memeriksa sesi, jadi setiap
// action wajib memanggil requireAuth() paling awal. Yang dikecualikan hanya
// login, startDemo, dan logout di auth.ts, yang memang bisa dipanggil tanpa sesi.
const SOURCES = import.meta.glob<string>(["/src/**/*.{ts,tsx}", "!/src/**/*.test.ts"], {
  query: "?raw",
  import: "default",
  eager: true,
});
const FILES = Object.entries(SOURCES).filter(([path]) => path.startsWith("/src/app/actions/"));

/** Nama dan isi setiap `export async function` di satu file. */
function actionsIn(code: string): [name: string, code: string][] {
  const parts = code.split(/^export async function /m).slice(1);
  return parts.map((part) => [part.match(/^\w+/)![0], part]);
}

const ACTIONS = FILES.filter(([path]) => path !== "/src/app/actions/auth.ts").flatMap(([, code]) =>
  actionsIn(code),
);

it.each(ACTIONS)("%s dimulai dengan requireAuth()", (_name, code) => {
  expect(code).toMatch(/^\w+\([\s\S]*?\): Promise<\w+> \{\s+(const user = )?await requireAuth\(\);/);
});

// Tes di atas hanya mengenali `export async function` di folder ini. Tes berikut
// memastikan tidak ada action yang ditulis dengan cara lain atau di tempat lain.
describe("tidak ada action yang luput dari tes di atas", () => {
  it.each(FILES)("%s hanya mengekspor dengan `export async function`", (_path, code) => {
    const others = code.match(/^export\b(?! async function \w| type ).*/gm);
    expect(others).toBeNull();
  });

  it("auth.ts hanya berisi login, startDemo, dan logout", () => {
    const names = actionsIn(SOURCES["/src/app/actions/auth.ts"]).map(([name]) => name);
    expect(names).toEqual(["login", "startDemo", "logout"]);
  });

  it('"use server" hanya dipakai di src/app/actions', () => {
    const paths = Object.entries(SOURCES)
      .filter(([, code]) => /^\s*["']use server["']/m.test(code))
      .map(([path]) => path);
    expect(paths.sort()).toEqual(FILES.map(([path]) => path).sort());
  });
});
