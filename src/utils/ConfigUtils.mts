import { axiosRequest } from "#utils/RequestUtils";
import { getStore, updateStore } from "#utils/StoreUtils";
import { API_PREFIX } from "#utils/ConstantUtils";
import { getProjectToken } from "#utils/ProjectTokenUtils";
import type { BMResponseData, ConfigData } from "#types/index";

export async function queryConfigData(): Promise<void> {
  try {
    const { sdk } = getStore();
    if (!sdk) {
      return;
    }

    // 获取 projectToken
    const projectToken = getProjectToken();
    if (!projectToken) {
      // eslint-disable-next-line no-console
      console.warn("BetterMonitor: Failed to get projectToken, skip querying config");
      return;
    }

    const requestUrl = `${API_PREFIX}project/sdk-config?token=${encodeURIComponent(projectToken)}&sdk=${sdk}`;
    const res = await axiosRequest<BMResponseData<ConfigData>>(requestUrl, {
      method: "get",
      timeout: 60 * 1000,
    });
    if (res.code === 200) {
      const configData = res.data;
      updateStore({
        ...configData,
      });
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.log(err);
  }
}
