import { rm } from "node:fs/promises";
import { PATH_DIST } from "#scripts/constants";

await rm(PATH_DIST, { recursive: true, force: true });
