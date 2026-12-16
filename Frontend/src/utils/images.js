export function getOptimizedRawgImage(url, size = "420x560") {
  if (typeof url !== "string" || !url) return url;
  if (!url.includes("media.rawg.io")) return url;
  if (/[-_]\d+x\d+(\.[a-z]+)(\?|$)/i.test(url)) return url;
  return url.replace(/(\.[a-z]+)(\?.*)?$/i, `-${size}$1$2`);
}
