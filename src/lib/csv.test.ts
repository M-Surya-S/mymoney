import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";

describe("csvCell", () => {
  it("angka dan null", () => {
    expect(csvCell(-5000)).toBe("-5000");
    expect(csvCell(null)).toBe("");
  });

  it("membungkus sel yang berisi pemisah, kutip, atau baris baru", () => {
    expect(csvCell("Tahu; tempe")).toBe('"Tahu; tempe"');
    expect(csvCell('kata "lucu"')).toBe('"kata ""lucu"""');
    expect(csvCell("baris\nbaru")).toBe('"baris\nbaru"');
    expect(csvCell("biasa, pakai koma")).toBe("biasa, pakai koma");
  });

  it("mencegah teks dibaca sebagai rumus", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+62812")).toBe("'+62812");
    expect(csvCell("-diskon")).toBe("'-diskon");
    expect(csvCell("@user")).toBe("'@user");
  });
});

describe("toCsv", () => {
  it("diawali BOM dan memakai CRLF", () => {
    expect(toCsv([["a", "b"], [1, null]])).toBe("\uFEFFa;b\r\n1;\r\n");
  });
});
