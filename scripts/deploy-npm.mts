import { getDirname, logInfo, logWarn, parseEnvFiles, publishNpmPackage, resolvePath, syncNpmMirror } from "nsuite";

const dir = getDirname(import.meta.url);
const { parsed } = parseEnvFiles([resolvePath(dir, "../../tech/.env")]);

const pkg = await publishNpmPackage({
  cwd: resolvePath(dir, ".."),
  token: parsed?.NPM_TOKEN || "",
});

logInfo(`等待 npm 官方源提供 ${pkg.name}@${pkg.version}`);

const result = await syncNpmMirror(pkg);

if (result.ok) logInfo(`[npmmirror] ${pkg.name}@${pkg.version} 已同步`);
else logWarn(result.message);
