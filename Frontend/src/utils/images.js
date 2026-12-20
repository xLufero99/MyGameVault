const RAWG_WIDTHS = [200, 420, 640, 720, 1280];

export function getOptimizedRawgImage(url, width = 420) {
  if (typeof url !== 'string' || !url) return url;
  if (!RAWG_WIDTHS.includes(width)) return url;

  try {
    const image = new URL(url);
    if (image.origin !== 'https://media.rawg.io') return url;
    const match = image.pathname.match(/^\/media\/(?:resize\/\d+\/-\/)?((?:games|screenshots)\/.+)$/);
    if (!match) return url;
    image.pathname = `/media/resize/${width}/-/${match[1]}`;
    return image.href;
  } catch {
    return url;
  }
}

export function getRawgSrcSet(url, widths = [200, 420, 640]) {
  if (!url || getOptimizedRawgImage(url, 200) === getOptimizedRawgImage(url, 420)) return undefined;
  return widths.map((width) => `${getOptimizedRawgImage(url, width)} ${width}w`).join(', ');
}
