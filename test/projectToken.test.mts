import { afterEach, beforeEach, expect, jest, test } from "@jest/globals";
import type { ParamsInitStore } from "#types/index";

const axiosRequest = jest
  .fn<(url: string, options: object) => Promise<{ code: number }>>()
  .mockResolvedValue({ code: 500 });
const sendBeacon = jest.fn<(url: string, body: string) => boolean>().mockReturnValue(true);
jest.unstable_mockModule("#utils/RequestUtils", () => ({ axiosRequest, sendBeacon }));
const shortToken = "mA-_" + "a".repeat(18) + "Q";
const options = { view: false, api: false, action: false, error: false };

beforeEach(async () => {
  jest.resetModules();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  const { updateStore } = await import("#utils/StoreUtils");
  updateStore({ sdk: "1.0.0" });
});

afterEach(() => {
  document.head.innerHTML = "";
  jest.restoreAllMocks();
});

test.each([
  { projectId: 1 },
  { projectId: "1" },
  { projectId: shortToken },
  { projectToken: "bm_" + "a".repeat(48) },
  { projectToken: "a.b.c" },
  { projectToken: "" },
  { projectToken: "123" },
  { projectToken: shortToken.slice(0, -1) },
  { projectToken: shortToken + "A" },
  { projectToken: shortToken.replace("-", "+") },
  { projectToken: shortToken.replace("m", "M") },
  { projectToken: 1 },
])("拒绝无效初始化 %j", async (input) => {
  const { default: monitor } = await import("#src/index");
  monitor.init({ ...options, ...input } as ParamsInitStore);
  monitor.addEvent("test");
  expect(axiosRequest).not.toHaveBeenCalled();
  expect(sendBeacon).not.toHaveBeenCalled();
});

test("配置查询使用 token，事件使用 pt", async () => {
  const projectToken = shortToken;
  const { default: monitor } = await import("#src/index");
  const settings = { ...options, projectToken, projectId: 123 };
  monitor.init(settings);
  expect(axiosRequest).toHaveBeenCalledWith(
    expect.stringContaining("sdk-config?token=" + projectToken + "&sdk=1.0.0"),
    expect.anything(),
  );
  monitor.addEvent("test");
  const body = JSON.parse(sendBeacon.mock.calls[0][1]);
  expect(body.pt).toBe(projectToken);
  expect(body).not.toHaveProperty("pi");
});

test.each([false, true])("脚本只读取 data-project-token，提供 Token %s", async (withToken) => {
  const script = document.createElement("script");
  script.src = "/better-monitor.js";
  script.dataset.projectId = "123";
  script.dataset.view = "0";
  script.dataset.error = "0";
  if (withToken) script.dataset.projectToken = shortToken;
  document.head.append(script);
  const { default: monitor } = await import("#src/index");
  monitor.addEvent("test");
  expect(axiosRequest).toHaveBeenCalledTimes(withToken ? 1 : 0);
  expect(sendBeacon).toHaveBeenCalledTimes(withToken ? 1 : 0);
});
