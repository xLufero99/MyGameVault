import { useEffect, useRef, useState } from "react";

const MUSIC_URL = "/music.mp3";
const POSITION_KEY = "mygamevault.music-player.position";
const PLAYER_SIZE = 72;

function clampPosition(position) {
  if (typeof window === "undefined") return position;
  return {
    x: Math.max(8, Math.min(position.x, window.innerWidth - PLAYER_SIZE - 8)),
    y: Math.max(8, Math.min(position.y, window.innerHeight - PLAYER_SIZE - 8)),
  };
}

function getInitialPosition() {
  if (typeof window === "undefined") return { x: 24, y: 24 };
  try {
    const saved = JSON.parse(localStorage.getItem(POSITION_KEY));
    if (saved && typeof saved.x === "number" && typeof saved.y === "number") {
      return clampPosition(saved);
    }
  } catch {
    // Use the default position when local storage contains invalid data.
  }
  return clampPosition({
    x: window.innerWidth - PLAYER_SIZE - 24,
    y: window.innerHeight - PLAYER_SIZE - 96,
  });
}

function FloatingMusicPlayer() {
  const audioRef = useRef(null);
  const dragRef = useRef(null);
  const [position, setPosition] = useState(getInitialPosition);
  const [isOpen, setIsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.55);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => localStorage.setItem(POSITION_KEY, JSON.stringify(position)), [position]);

  useEffect(() => {
    const handleResize = () => setPosition((current) => clampPosition(current));
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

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

  function startDragging(event) {
    if (event.target.closest("button, input")) return;
    dragRef.current = {
      offsetX: event.clientX - position.x,
      offsetY: event.clientY - position.y,
    };
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function drag(event) {
    if (!dragRef.current) return;
    setPosition(clampPosition({
      x: event.clientX - dragRef.current.offsetX,
      y: event.clientY - dragRef.current.offsetY,
    }));
  }

  function stopDragging() {
    dragRef.current = null;
    setIsDragging(false);
  }

  return (
    <section
      aria-label="Reproductor de música"
      className={`fixed z-50 select-none ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
      style={{ left: position.x, top: position.y, touchAction: "none" }}
      onPointerDown={startDragging}
      onPointerMove={drag}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
    >
      <audio ref={audioRef} src={MUSIC_URL} loop onEnded={() => setIsPlaying(false)} />
      {isOpen && (
        <div className="mb-2 w-56 border-4 border-vault-primary bg-vault-card p-3 text-xs text-vault-text shadow-[4px_4px_0_#000]">
          <div className="mb-3 flex items-center justify-between font-pixel text-[9px] text-vault-primary">
            <span>VAULT RADIO</span>
            <button type="button" aria-label="Cerrar controles de música" className="text-vault-muted hover:text-vault-text" onClick={() => setIsOpen(false)}>×</button>
          </div>
          <p className="mb-3 font-mono text-[10px] text-vault-muted">{isPlaying ? "Reproduciendo música..." : "Listo para reproducir"}</p>
          <label className="flex items-center gap-2 font-mono text-[10px]">
            <span>VOL</span>
            <input aria-label="Volumen" className="w-full accent-vault-primary" type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} />
          </label>
        </div>
      )}
      <div className="flex items-center gap-1 border-4 border-vault-primary bg-vault-bg p-1 shadow-[4px_4px_0_#000]">
        <button type="button" aria-label={isPlaying ? "Pausar música" : "Reproducir música"} className="grid h-12 w-12 place-items-center border-2 border-vault-secondary bg-vault-card font-pixel text-lg text-vault-secondary transition hover:bg-vault-secondary hover:text-vault-bg" onClick={togglePlayback}>{isPlaying ? "Ⅱ" : "♫"}</button>
        <button type="button" aria-label={isMuted ? "Activar sonido" : "Silenciar música"} className="grid h-12 w-8 place-items-center border-2 border-vault-primary bg-vault-card font-mono text-sm text-vault-primary hover:bg-vault-primary hover:text-vault-bg" onClick={() => setIsMuted((current) => !current)}>{isMuted ? "×" : "♪"}</button>
        <button type="button" aria-label="Mostrar controles de música" className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center border-2 border-vault-primary bg-vault-bg font-mono text-xs text-vault-primary hover:bg-vault-primary hover:text-vault-bg" onClick={() => setIsOpen((current) => !current)}>{isOpen ? "−" : "+"}</button>
      </div>
    </section>
  );
}

export default FloatingMusicPlayer;
