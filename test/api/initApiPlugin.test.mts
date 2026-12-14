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
    updateStore({ api: true, projectId: 1, queuedApis: [], getUserId: () => "test" });
    initApiPlugin();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    updateStore({ queuedApis: [] });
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

  test.each(["40/browser-sync,", '42["hello"]', "a=1&b=2", "hello", "", "  "])("跳过非 JSON 字符串 %p", (body) => {
    const parse = jest.spyOn(JSON, "parse");
    expect(sendRequest(body)).toBe("{}");
    expect(parse).not.toHaveBeenCalledWith(body);
  });

  test.each(["{invalid}", new FormData(), null])("无法采集时保留默认值 %p", (body) => {
    expect(sendRequest(body)).toBe("{}");
  });

  test.each(['  {"id":1} ', "[1,2]", '"text"', "true", "false", "null", "40", "-1.2e+3"])("采集 JSON %p", (body) => {
    expect(sendRequest(body)).toBe(JSON.stringify(JSON.parse(body)));
  });
});
