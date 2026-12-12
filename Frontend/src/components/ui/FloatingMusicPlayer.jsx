import { useEffect, useRef, useState } from "react";

const MUSIC_URL = "/music.mp3";

function FloatingMusicPlayer() {
  const audioRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.55);

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = volume;
    audioRef.current.muted = isMuted;
  }, [volume, isMuted]);

  useEffect(() => () => audioRef.current?.pause(), []);

  async function togglePlayback() {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }
    try {
      await audioRef.current.play();
      setIsPlaying(true);
    } catch {
      setIsOpen(true);
    }
  }

  return (
    <section
      aria-label="Reproductor de música"
      className="absolute right-8 top-8 z-30 select-none md:right-24 md:top-8"
    >
      <audio ref={audioRef} src={MUSIC_URL} loop onEnded={() => setIsPlaying(false)} />
      {isOpen && (
        <div className="mb-2 w-48 border-2 border-vault-primary bg-vault-card p-2 text-xs text-vault-text shadow-[3px_3px_0_#000]">
          <div className="mb-2 flex items-center justify-between font-pixel text-[8px] text-vault-primary">
            <span>VAULT RADIO</span>
            <button type="button" aria-label="Cerrar controles de música" className="text-vault-muted hover:text-vault-text" onClick={() => setIsOpen(false)}>×</button>
          </div>
          <p className="mb-2 font-mono text-[9px] text-vault-muted">{isPlaying ? "Reproduciendo música..." : "Listo para reproducir"}</p>
          <div className="mb-2 flex gap-1">
            <button type="button" aria-label={isPlaying ? "Pausar música" : "Reproducir música"} className="flex-1 border border-vault-secondary bg-vault-bg py-1 font-pixel text-[10px] text-vault-secondary hover:bg-vault-secondary hover:text-vault-bg" onClick={togglePlayback}>{isPlaying ? "Ⅱ PAUSA" : "▶ PLAY"}</button>
            <button type="button" aria-label={isMuted ? "Activar sonido" : "Silenciar música"} className="border border-vault-primary bg-vault-bg px-2 font-mono text-xs text-vault-primary hover:bg-vault-primary hover:text-vault-bg" onClick={() => setIsMuted((current) => !current)}>{isMuted ? "×" : "♪"}</button>
          </div>
          <label className="flex items-center gap-2 font-mono text-[10px]">
            <span>VOL</span>
            <input aria-label="Volumen" className="w-full accent-vault-primary" type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} />
          </label>
        </div>
      )}
      {!isOpen && (
        <button type="button" aria-label="Abrir reproductor de música" className="block h-14 w-14 border-0 bg-transparent p-0 transition hover:brightness-125 md:h-24 md:w-24" onClick={() => setIsOpen(true)}>
          <img src="/music-player.png" alt="Abrir reproductor" className="h-full w-full object-contain" style={{ imageRendering: "pixelated" }} />
        </button>
      )}
    </section>
  );
}

export default FloatingMusicPlayer;
