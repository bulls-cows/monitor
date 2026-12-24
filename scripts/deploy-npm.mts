import { parseEnvFiles, getDirname, joinPath } from "nsuite";
import { execSync } from "child_process";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const __dirname = getDirname(import.meta.url);
const envPath = joinPath(__dirname, "../../tech/.env");

const { parsed } = parseEnvFiles([envPath]);
const NPM_TOKEN = parsed?.NPM_TOKEN || "";
if (!NPM_TOKEN) {
  throw new Error(`No NPM_TOKEN detected!`);
}

const { name, version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
  name: string;
  version: string;
};

process.env.NPM_TOKEN = NPM_TOKEN;
execSync(
  `npm config set //registry.npmjs.org/:_authToken=${NPM_TOKEN} && npm publish --registry=https://registry.npmjs.org/ --auth-type=legacy`,
  {
    stdio: "inherit",
    env: process.env,
  },
);

const mirror = "https://registry.npmmirror.com";

async function retry<T>(
  action: (signal: AbortSignal) => Promise<T>,
  deadline: number,
  attempts = Infinity,
): Promise<T> {
  while (true) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("等待版本同步超时");
    try {
      return await action(AbortSignal.timeout(Math.min(5000, remaining)));
    } catch (error) {
      if (--attempts <= 0 || Date.now() + 3000 >= deadline) throw error;
      await delay(3000);
    }
  }
}

async function waitForVersion(registry: string, name: string, version: string, deadline: number) {
  console.log(`等待 ${registry} 提供 ${name}@${version}`);
  await retry(async (signal) => {
    const url = `${registry}/${name}/${version}?t=${Date.now()}`;
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`查询版本失败 HTTP ${response.status}`);
    const data = (await response.json()) as { version?: string };
    if (data.version !== version) throw new Error("目标版本尚未生效");
  }, deadline);
}

async function syncNpmMirror(name: string, version: string) {
  const deadline = Date.now() + 60_000;
  try {
    await waitForVersion("https://registry.npmjs.org", name, version, deadline);
    const logId = await retry(
      async (signal) => {
        const response = await fetch(`${mirror}/${name}/sync`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: "{}",
          signal,
        });
        if (!response.ok) throw new Error(`提交同步失败 HTTP ${response.status}`);
        const data = (await response.json()) as { ok?: boolean; logId?: string };
        if (!data.ok || !data.logId) throw new Error("镜像未返回同步任务编号");
        return data.logId;
      },
      deadline,
      3,
    );
    console.log(`同步日志 ${mirror}/-/package/${name}/syncs/${logId}/log`);
    await waitForVersion(mirror, name, version, deadline);
    console.log(`[npmmirror] ${name}@${version} 已同步`);
  } catch (error) {
    console.warn(
      `[npmmirror] ${name}@${version} 已发布到 npm，未确认镜像同步。可手动同步 https://npmmirror.com/sync/${name}`,
      error,
    );
  }
}

await syncNpmMirror(name, version);
