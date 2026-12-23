import { afterAll, afterEach, beforeAll, describe, expect, jest, test } from "@jest/globals";
import { addApis } from "#api/addApi";
import { initApiPlugin } from "#plugin/api/initApiPlugin";
import { getStore, updateStore } from "#utils/StoreUtils";

describe("XHR 请求体采集", () => {
  const { open, send } = XMLHttpRequest.prototype;
  const originalStore = { ...getStore() };
  const nativeSend = jest.fn<typeof send>();

  beforeAll(() => {
    XMLHttpRequest.prototype.send = nativeSend;
    updateStore({ api: true, projectToken: "bm_" + "a".repeat(48), queuedApis: [], getUserId: () => "test" });
    initApiPlugin();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    updateStore({ queuedApis: [], blackList: [] });
  });

  afterAll(() => {
    Object.assign(XMLHttpRequest.prototype, { open, send });
    window.removeEventListener("beforeunload", addApis);
    updateStore(originalStore);
  });

  function sendRequest(body: string | FormData | null) {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/test");
    const log = jest.spyOn(console, "log").mockImplementation(() => {});
    xhr.send(body);
    expect(nativeSend.mock.calls[0][0]).toBe(body);
    expect(log).not.toHaveBeenCalled();
    xhr.dispatchEvent(new ProgressEvent("loadend"));
    return getStore().queuedApis[0].da;
  }

  test.each(["40/browser-sync,", '42["hello"]', "hello", "", "  "])("保留非 JSON 原文 %p", (body) => {
    const parse = jest.spyOn(JSON, "parse");
    expect(sendRequest(body)).toBe(JSON.stringify(body));
    expect(parse).not.toHaveBeenCalledWith(body);
  });

  test.each([new FormData(), null])("无数据时保留默认值 %p", (body) => {
    expect(sendRequest(body)).toBe("{}");
  });

  test("序列化表单", () => {
    expect(sendRequest("a=1&b=2")).toBe('{"a":"1","b":"2"}');
  });

  test("仍然限制上报长度", () => {
    expect(sendRequest("x".repeat(2048)).length).toBeLessThanOrEqual(getStore().fields.MAX_LENGTH_API_PAYLOAD);
  });

  test("黑名单请求绕过采集，复用实例不会触发旧请求的上报", () => {
    const rule = /\/browser-sync\/socket\.io/g;
    rule.lastIndex = 100;
    updateStore({ blackList: [rule] });
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/previous");
    xhr.send("previous");
    const parse = jest.spyOn(JSON, "parse");
    const listen = jest.spyOn(xhr, "addEventListener");
    for (let i = 0; i < 2; i++) {
      xhr.open("POST", "/browser-sync/socket.io/?transport=polling");
      xhr.send('{"skip":true}');
      xhr.dispatchEvent(new ProgressEvent("loadend"));
    }
    expect(nativeSend).toHaveBeenCalledTimes(3);
    expect(nativeSend).toHaveBeenLastCalledWith('{"skip":true}');
    expect(parse).not.toHaveBeenCalledWith('{"skip":true}');
    expect(listen).not.toHaveBeenCalled();
    expect(rule.lastIndex).toBe(100);
    expect(getStore().queuedApis).toHaveLength(0);
    xhr.open("POST", "/allowed");
    xhr.send("ok");
    xhr.dispatchEvent(new ProgressEvent("loadend"));
    expect(getStore().queuedApis).toHaveLength(1);
    expect(getStore().queuedApis[0].da).toBe('"ok"');
  });

  test("重定向到黑名单时跳过响应采集", () => {
    updateStore({ blackList: ["/excluded"] });
    const xhr = new XMLHttpRequest();
    xhr.open("GET", "/redirect");
    xhr.send();
    Object.defineProperty(xhr, "responseURL", { value: "https://example.org/excluded" });
    const headers = jest.spyOn(xhr, "getAllResponseHeaders");
    xhr.dispatchEvent(new ProgressEvent("loadend"));
    expect(headers).not.toHaveBeenCalled();
    expect(getStore().queuedApis).toHaveLength(0);
  });

  test.each(['  {"id":1} ', "[1,2]", '"text"', "true", "false", "null", "40", "-1.2e+3"])("采集 JSON %p", (body) => {
    expect(sendRequest(body)).toBe(JSON.stringify(JSON.parse(body)));
  });
});
