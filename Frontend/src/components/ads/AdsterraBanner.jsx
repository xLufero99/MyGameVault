import { useEffect, useRef, useState } from 'react';

const AD_KEY = 'aac376b1e714cd7ca543bd982e0b0c0e';
const AD_SCRIPT = `https://bauval.org/22/${AD_KEY}`;

export default function AdsterraBanner() {
  const containerRef = useRef(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    const element = containerRef.current;
    if (!element || !('IntersectionObserver' in window)) {
      setShouldLoad(true);
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setShouldLoad(true);
        observer.disconnect();
      }
    }, { rootMargin: '300px 0px' });

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!shouldLoad || !containerRef.current || containerRef.current.dataset.loaded) return undefined;

    const container = containerRef.current;
    const optionsScript = document.createElement('script');
    optionsScript.text = `atOptions = { key: '${AD_KEY}', format: 'iframe', height: 250, width: 300, params: {} };`;
    const adScript = document.createElement('script');
    adScript.src = AD_SCRIPT;
    adScript.async = true;
    adScript.setAttribute('data-cfasync', 'false');
    container.append(optionsScript, adScript);
    container.dataset.loaded = 'true';

    return () => {
      optionsScript.remove();
      adScript.remove();
    };
  }, [shouldLoad]);

  return (
    <aside className="col-span-full flex justify-center py-4" aria-label="Publicidad">
      <div className="flex min-h-[278px] w-full max-w-[340px] flex-col items-center gap-2 border border-vault-border/50 bg-vault-card/20 p-2">
        <span className="font-mono-custom text-[0.55rem] tracking-widest text-vault-muted">PUBLICIDAD</span>
        <div ref={containerRef} className="flex h-[250px] w-[300px] items-center justify-center overflow-hidden" />
      </div>
    </aside>
  );
}
