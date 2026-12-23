import { axiosRequest, sendBeacon } from "#utils/RequestUtils";
import { getStore, updateStore } from "#utils/StoreUtils";
import { API_PREFIX } from "#utils/ConstantUtils";
import { isString } from "#utils/TypeUtils";
import { limitStringLength } from "#utils/StringUtils";
import { getProjectToken, isProjectToken } from "#utils/ProjectTokenUtils";
import type { RequestItemAddApi, RequestListData } from "#types/index";

/**
 * 批量上报接口日志
 */
export const addApis = async (): Promise<void> => {
  const { queuedApis } = getStore();

  if (queuedApis.length === 0) return;

  // 确保所有队列中的数据都有有效的 projectToken
  const validApis = queuedApis.filter((api) => isProjectToken(api.pt));
  if (validApis.length === 0) {
    updateStore({ queuedApis: [] });
    return;
  }

  const requestUrl = `${API_PREFIX}api/addApis`;
  const requestData: RequestListData<RequestItemAddApi> = { l: validApis };
  const stringifyRequestData = JSON.stringify(requestData);
  const isQueued = sendBeacon(requestUrl, stringifyRequestData);
  if (!isQueued) {
    axiosRequest(requestUrl, {
      method: "post",
      headers: {
        "Content-Type": "application/json", // 告诉服务器你发送的是 JSON
      },
      body: stringifyRequestData,
      timeout: 60 * 1000,
    }).catch((err: any) => {
      // eslint-disable-next-line no-console
      console.log(err);
    });
  }
  updateStore({ queuedApis: [] });
};

export const isApiBlacklisted = (apiUrl: string): boolean => {
  if (!location.href.includes("orzzone.com") && apiUrl.includes("cdn.orzzone.com")) return true;
  return getStore().blackList.some((keyword) => {
    if (isString(keyword)) return apiUrl.includes(keyword);
    // 避免带 g 或 y 的正则在连续请求之间共享 lastIndex。
    const rule = keyword.global || keyword.sticky ? new RegExp(keyword) : keyword;
    return rule.test(apiUrl);
  });
};

/**
 * @apiAnalyze
 * 添加接口上报日志
 * @since 0.02
 * @param params {Object} 包含字段`{ pageUrl: string; apiUrl: string; payload: string; response: string; json: string; }`
 * @return {Promise<void>}
 */
export const addApi = (params: RequestItemAddApi): void => {
  if (isApiBlacklisted(params.au)) return;
  const { queuedApis, sdk, fields } = getStore();

  // 获取 projectToken
  const projectToken = getProjectToken();
  if (!projectToken) {
    // eslint-disable-next-line no-console
    console.warn("BetterMonitor: Failed to get projectToken, skip reporting");
    return;
  }

  // 对上报字段长度进行限制
  params.pu = limitStringLength(params.pu, fields.MAX_LENGTH_PAGE_URL);
  params.au = limitStringLength(params.au, fields.MAX_LENGTH_API_URL);
  params.u = limitStringLength(params.u, fields.MAX_LENGTH_USER_ID);
  params.m = limitStringLength(params.m, fields.MAX_LENGTH_HTTP_METHOD);
  params.st = limitStringLength(params.st, fields.MAX_LENGTH_HTTP_STATUS);
  params.rh = limitStringLength(params.rh, fields.MAX_LENGTH_RESPONSE_HEADERS);
  if (params.pa.length + params.da.length > fields.MAX_LENGTH_API_PAYLOAD) {
    const ratio = fields.MAX_LENGTH_API_PAYLOAD / (params.pa.length + params.da.length);
    params.pa = limitStringLength(params.pa, Math.floor(params.pa.length * ratio) - 1);
    params.da = limitStringLength(params.da, Math.floor(params.da.length * ratio) - 1);
  }

  // 设置 projectToken 和 sdk
  params.pt = projectToken;
  params.s = sdk;

  queuedApis.push(params);
  updateStore({ queuedApis });

  if (getStore().queuedApis.length > 5) {
    addApis().catch((err) => {
      // eslint-disable-next-line no-console
      console.log(err);
    });
  }
};
