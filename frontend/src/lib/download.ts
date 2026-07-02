import { api } from "./api";

/* Скачивает защищённый артефакт через API (с JWT) и сохраняет файл. */
export async function downloadArtifact(
  orderId: string,
  artifact: "result" | "report-before" | "report-after" | "report-detailed" | "source",
  fallbackName = "file"
) {
  const resp = await api.get(`/orders/${orderId}/download/${artifact}`, {
    responseType: "blob",
  });
  const cd = resp.headers["content-disposition"] as string | undefined;
  let name = fallbackName;
  const m = cd?.match(/filename\*=UTF-8''([^;]+)/);
  if (m) name = decodeURIComponent(m[1]);

  const url = URL.createObjectURL(resp.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
