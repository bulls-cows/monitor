// 数字需要检查全文，避免把带数字前缀的协议报文当作 JSON。
const jsonCandidate = /^(?:[{"[]|(?:true|false|null|-?\d[\d.eE+-]*)$)/;
const formPair = /^[\w.*+%~-]+=[\w.*+%~-]*$/;

const fileInfo = ({ name, size, type }: File) => ({ name, size, type });

const parseFormEntries = (form: FormData | URLSearchParams) => {
  type Field = string | ReturnType<typeof fileInfo>;
  const fields: Record<string, Field | Field[]> = Object.create(null);
  form.forEach((value, key) => {
    const field = typeof value === "string" ? value : fileInfo(value);
    const previous = fields[key];
    if (Array.isArray(previous)) previous.push(field);
    else fields[key] = previous === undefined ? field : [previous, field];
  });
  return fields;
};

export const parseRequestBody = (body?: Document | XMLHttpRequestBodyInit | null): unknown => {
  if (body == null) return {};

  try {
    if (typeof body === "string") {
      if (jsonCandidate.test(body.trim())) return JSON.parse(body);
      if (!body.split("&").every((pair) => formPair.test(pair))) return body;
      // URLSearchParams 会替换无效的编码，先校验以便失败时保留原文。
      decodeURIComponent(body);
      return parseFormEntries(new URLSearchParams(body));
    }
    if (body instanceof URLSearchParams || body instanceof FormData) return parseFormEntries(body);
    if (body instanceof File) return fileInfo(body);
    if (body instanceof Blob) return { size: body.size, type: body.type };
    if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
      return { type: body.constructor.name, byteLength: body.byteLength };
    }
    if (body instanceof Document) return new XMLSerializer().serializeToString(body);
  } catch {
    // 采集异常不能阻断原始请求。
    return typeof body === "string" ? body : {};
  }
  return {};
};
