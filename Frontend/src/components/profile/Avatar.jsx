import { useState } from "react";
import { isValidAvatarUrl } from "../../services/profile";

const SIZE_CLASSES = {
  sm: "w-16 h-16 text-2xl",
  md: "w-20 h-20 sm:w-24 sm:h-24 text-3xl sm:text-4xl",
  lg: "w-20 h-20 sm:w-24 sm:h-24 lg:w-28 lg:h-28 text-3xl sm:text-4xl",
};

export default function Avatar({ src, username, size = "lg", className = "" }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const normalizedSrc = typeof src === "string" ? src.trim() : "";
  const usableSrc = normalizedSrc && isValidAvatarUrl(normalizedSrc) && failedSrc !== normalizedSrc;
  const safeUsername = typeof username === "string" && username.trim() ? username.trim() : "Usuario";
  const initial = safeUsername.charAt(0).toUpperCase() || "?";
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.lg;

  return (
    <div
      className={`shrink-0 overflow-hidden border-2 border-vault-primary bg-vault-card/80 flex items-center justify-center text-vault-primary font-mono-custom font-bold shadow-[0_0_20px_rgba(224,64,251,0.28)] ${sizeClass} ${className}`}
    >
      {usableSrc ? (
        <img
          src={normalizedSrc}
          alt={`Avatar de ${safeUsername}`}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(normalizedSrc)}
        />
      ) : (
        <span role="img" aria-label={`Avatar de ${safeUsername}`} className="select-none leading-none">
          {initial}
        </span>
      )}
    </div>
  );
}
