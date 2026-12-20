import { useState } from 'react';
import { getOptimizedRawgImage, getRawgSrcSet } from '../../utils/images.js';

function ImageSource({ src, size, widths, sizes, priority, fallback, ...props }) {
  const [useOriginal, setUseOriginal] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!src || failed) return fallback ?? null;

  const optimized = getOptimizedRawgImage(src, size);
  const srcSet = useOriginal ? undefined : getRawgSrcSet(src, widths);

  function handleError() {
    if (!useOriginal && (optimized !== src || srcSet)) {
      setUseOriginal(true);
    } else {
      setFailed(true);
    }
  }

  return (
    <img
      {...props}
      src={useOriginal ? src : optimized}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'low'}
      decoding="async"
      onError={handleError}
    />
  );
}

export default function RawgImage({ src, size = 420, priority = false, ...props }) {
  return <ImageSource key={src} src={src} size={size} priority={priority} {...props} />;
}
