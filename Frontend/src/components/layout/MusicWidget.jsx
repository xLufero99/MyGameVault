import { useEffect, useRef, useState } from 'react';

function MusicWidget() {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.75);
  const [isWinking, setIsWinking] = useState(false);

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, []);

  useEffect(() => {
    const winkTimer = window.setInterval(() => {
      setIsWinking(true);
      window.setTimeout(() => setIsWinking(false), 260);
    }, 5000);
    return () => window.clearInterval(winkTimer);
  }, []);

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
      setIsPlaying(false);
    }
  }

  function restartTrack() {
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    if (!isPlaying) void togglePlayback();
  }

  let playbackIcon = '▶';
  if (isPlaying) {
    playbackIcon = '| |';
    if (isWinking) playbackIcon = '| -';
  }

  return (
    <div className="hidden h-12 w-36 shrink-0 flex-col items-center justify-center gap-0 overflow-hidden md:flex" aria-label="Reproductor de música">
      <audio ref={audioRef} src="/music.mp3" autoPlay loop onEnded={() => setIsPlaying(false)}>
        <track kind="captions" src="/music-captions.vtt" srcLang="es" label="Español" default />
      </audio>
      <div className="music-marquee w-full" title="Canción actual">
        <div className={`music-marquee-track ${!isPlaying ? 'music-marquee-paused' : ''}`}>
          <span>REPRODUCIENDO · MUSICVAULT RADIO · </span>
          <span aria-hidden="true">REPRODUCIENDO · MUSICVAULT RADIO · </span>
        </div>
      </div>
      <div className="flex items-center justify-center gap-5 text-vault-primary">
        <button type="button" aria-label="Reiniciar música" className="music-control font-pixel" onClick={restartTrack}>◀|</button>
        <button type="button" aria-label={isPlaying ? 'Pausar música' : 'Reproducir música'} className="music-control music-play-control relative -top-0.5 z-10 font-pixel px-1" onClick={togglePlayback}>{playbackIcon}</button>
        <button type="button" aria-label="Reiniciar canción" className="music-control font-pixel" onClick={restartTrack}>|▶</button>
      </div>
      <input aria-label="Volumen" className="music-volume" style={{ background: `linear-gradient(to right, var(--px-primary) 0%, var(--px-primary) ${volume * 100}%, rgba(255,255,255,.35) ${volume * 100}%)` }} type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} />
    </div>
  );
}

export default MusicWidget;
