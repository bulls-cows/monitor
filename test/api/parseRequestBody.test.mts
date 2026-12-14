import { describe, expect, test } from "@jest/globals";
import { parseRequestBody } from "#utils/RequestBodyUtils";

describe("解析请求体", () => {
  test.each([
    "{invalid}",
    "  {bad=a} ",
    "plain text = value",
    "a=%ZZ",
    "a=%E0",
    "a=1&broken",
    "https://example.org/?a=1",
  ])("保留原文 %p", (body) => {
    expect(parseRequestBody(body)).toBe(body);
  });

  test("优先解析 JSON 字符串", () => {
    expect(parseRequestBody('"a=1"')).toBe("a=1");
    expect(parseRequestBody(undefined)).toEqual({});
  });

  test("表单解码并保留重复键、空值和特殊字段名", () => {
    const body = "a=1&a=2&a=3&name=A+B%2BC&empty=&__proto__=ok";
    const expected = { a: ["1", "2", "3"], name: "A B+C", empty: "", ["__proto__"]: "ok" };
    expect(parseRequestBody(body)).toEqual(expected);
    expect(parseRequestBody(new URLSearchParams(body))).toEqual(expected);
  });

  test("文件只采集元信息，表单同名字段按顺序保留", () => {
    const file = new File(["abc"], "a.txt", { type: "text/plain" });
    const info = { name: "a.txt", size: 3, type: "text/plain" };
    const form = new FormData();
    form.append("item", "text");
    form.append("item", file);
    expect(parseRequestBody(file)).toEqual(info);
    expect(parseRequestBody(form)).toEqual({ item: ["text", info] });
  });

  test("二进制只记录类型和实际长度", () => {
    expect(parseRequestBody(new Blob(["abc"], { type: "text/plain" }))).toEqual({ size: 3, type: "text/plain" });
    const buffer = new ArrayBuffer(8);
    expect(parseRequestBody(buffer)).toEqual({ type: "ArrayBuffer", byteLength: 8 });
    expect(parseRequestBody(new Uint16Array(buffer, 2, 2))).toEqual({ type: "Uint16Array", byteLength: 4 });
    expect(parseRequestBody(new DataView(buffer))).toEqual({ type: "DataView", byteLength: 8 });
  });

  test("序列化 XML 文档", () => {
    const doc = new DOMParser().parseFromString("<root/>", "application/xml");
    expect(parseRequestBody(doc)).toBe("<root/>");
  });
});
