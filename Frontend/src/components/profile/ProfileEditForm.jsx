import { useEffect, useRef, useState } from "react";
import Avatar from "./Avatar";
import {
  AVATAR_URL_MAX_LENGTH,
  BIO_MAX_LENGTH,
  isValidAvatarUrl,
} from "../../services/profile";

function valuesFromUser(user) {
  return {
    avatar_url: typeof user?.avatar_url === "string" ? user.avatar_url : "",
    bio: typeof user?.bio === "string" ? user.bio : "",
    profile_visibility: user?.profile_visibility === "private" ? "private" : "public",
    reviewed_games_visibility: user?.reviewed_games_visibility === "private" ? "private" : "public",
  };
}

function validateValues(values) {
  const errors = {};
  const avatar = values.avatar_url.trim();

  if (avatar.length > AVATAR_URL_MAX_LENGTH) {
    errors.avatar_url = `La URL del avatar no puede superar los ${AVATAR_URL_MAX_LENGTH} caracteres.`;
  } else if (avatar && !isValidAvatarUrl(avatar)) {
    errors.avatar_url = "Usa una URL http:// o https:// válida o deja el campo vacío.";
  }

  if (values.bio.length > BIO_MAX_LENGTH) {
    errors.bio = `La biografía no puede superar los ${BIO_MAX_LENGTH} caracteres.`;
  }

  if (values.profile_visibility !== "public" && values.profile_visibility !== "private") {
    errors.profile_visibility = "Selecciona una visibilidad válida.";
  }
  if (values.reviewed_games_visibility !== "public" && values.reviewed_games_visibility !== "private") errors.reviewed_games_visibility = "Selecciona una visibilidad válida.";

  return errors;
}

function focusProfileError(errors, refs) {
  const firstError = ["avatar_url", "bio", "profile_visibility", "reviewed_games_visibility"].find((field) => errors[field]);
  refs[firstError]?.current?.focus();
}

function buildProfilePayload(values, baseValues) {
  const payload = {};
  const avatar = values.avatar_url.trim() || null;
  const baseAvatar = baseValues.avatar_url.trim() || null;
  const bio = values.bio.trim() === "" ? null : values.bio;
  const baseBio = baseValues.bio.trim() === "" ? null : baseValues.bio;
  if (avatar !== baseAvatar) payload.avatar_url = avatar;
  if (bio !== baseBio) payload.bio = bio;
  if (values.profile_visibility !== baseValues.profile_visibility) payload.profile_visibility = values.profile_visibility;
  if (values.reviewed_games_visibility !== baseValues.reviewed_games_visibility) payload.reviewed_games_visibility = values.reviewed_games_visibility;
  return payload;
}

export default function ProfileEditForm({ user, onSubmit, onCancel }) {
  const [baseValues, setBaseValues] = useState(() => valuesFromUser(user));
  const [values, setValues] = useState(() => valuesFromUser(user));
  const [touched, setTouched] = useState({ avatar_url: false, bio: false, profile_visibility: false, reviewed_games_visibility: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const abortRef = useRef(null);
  const avatarRef = useRef(null);
  const bioRef = useRef(null);
  const visibilityRef = useRef(null);

  useEffect(() => () => {
    abortRef.current?.abort();
  }, []);

  const localErrors = validateValues(values);
  const fieldError = (name) => (
    serverFieldErrors[name] || ((touched[name] || submitAttempted) ? localErrors[name] : "")
  );
  const avatarError = fieldError("avatar_url");
  const bioError = fieldError("bio");
  const visibilityError = fieldError("profile_visibility");

  const normalizedAvatar = values.avatar_url.trim() || null;
  const baseAvatar = baseValues.avatar_url.trim() || null;
  const normalizedBio = values.bio.trim() === "" ? null : values.bio;
  const baseBio = baseValues.bio.trim() === "" ? null : baseValues.bio;
  const hasChanges =
    normalizedAvatar !== baseAvatar ||
    normalizedBio !== baseBio ||
    values.profile_visibility !== baseValues.profile_visibility ||
    values.reviewed_games_visibility !== baseValues.reviewed_games_visibility;

  function clearTransientMessages() {
    setFormError("");
    setSuccessMessage("");
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    clearTransientMessages();
    setServerFieldErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function handleBlur(event) {
    const { name } = event.target;
    setTouched((current) => ({ ...current, [name]: true }));
  }

  function handleCancel() {
    if (submittingRef.current) return;
    abortRef.current?.abort();
    onCancel?.();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;

    setSubmitAttempted(true);
    clearTransientMessages();
    setServerFieldErrors({});

    const errors = validateValues(values);
    if (Object.keys(errors).length > 0) {
      focusProfileError(errors, {
        avatar_url: avatarRef,
        bio: bioRef,
        profile_visibility: visibilityRef,
        reviewed_games_visibility: visibilityRef,
      });
      return;
    }

    if (!hasChanges) {
      setFormError("No hay cambios para guardar.");
      return;
    }

    if (typeof onSubmit !== "function") {
      setFormError("No se pudo guardar el perfil. Inténtalo de nuevo.");
      return;
    }

    const payload = buildProfilePayload(values, baseValues);

    const controller = new AbortController();
    abortRef.current = controller;
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const updated = await onSubmit(payload, { signal: controller.signal });
      if (controller.signal.aborted) return;

      const nextValues = valuesFromUser(updated);
      setBaseValues(nextValues);
      setValues(nextValues);
      setTouched({ avatar_url: false, bio: false, profile_visibility: false, reviewed_games_visibility: false });
      setSubmitAttempted(false);
      setServerFieldErrors({});
      setSuccessMessage("Perfil actualizado correctamente.");
    } catch (error) {
      if (controller.signal.aborted || error?.isAborted) return;

      const nextFieldErrors = error?.fieldErrors && typeof error.fieldErrors === "object"
        ? error.fieldErrors
        : {};
      setServerFieldErrors(nextFieldErrors);
      const hasFieldErrors = Object.keys(nextFieldErrors).length > 0;
      setFormError(hasFieldErrors ? "" : (error?.message || "No se pudo guardar el perfil. Inténtalo de nuevo."));

      focusProfileError(nextFieldErrors, {
        avatar_url: avatarRef,
        bio: bioRef,
        profile_visibility: visibilityRef,
        reviewed_games_visibility: visibilityRef,
      });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      submittingRef.current = false;
      if (!controller.signal.aborted) setIsSubmitting(false);
    }
  }

  return (
    <div className="animate-fade">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mx-auto max-w-2xl border border-vault-primary bg-vault-card shadow-[0_0_30px_rgba(224,64,251,0.16)]">
          <div className="flex items-center justify-between gap-4 border-b border-vault-primary/30 bg-vault-primary/10 px-4 py-3">
            <div className="flex items-center gap-2" aria-hidden="true">
              <span className="h-2.5 w-2.5 bg-vault-red" />
              <span className="h-2.5 w-2.5 bg-vault-yellow" />
              <span className="h-2.5 w-2.5 bg-vault-green" />
            </div>
            <p className="font-mono-custom text-[0.62rem] tracking-[0.08em] text-vault-primary sm:text-xs">
              EDITAR_PERFIL.exe
            </p>
            <div className="w-10" aria-hidden="true" />
          </div>

          <form className="space-y-6 p-5 sm:p-7" onSubmit={handleSubmit} noValidate>
            <div>
              <p className="font-mono-custom text-[0.68rem] leading-relaxed text-vault-muted sm:text-xs">
                &gt; ACTUALIZA TU AVATAR, BIOGRAFÍA Y VISIBILIDAD.
              </p>
              <h1 className="mt-4 font-pixel text-vault-primary glow-primary text-[1.05rem] leading-[1.7] tracking-[0.04em] sm:text-[1.3rem]">
                EDITAR PERFIL
              </h1>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex flex-col items-center gap-2 sm:pt-7">
                <Avatar src={values.avatar_url} username={user?.username} size="sm" />
                <span className="font-mono-custom text-[0.6rem] tracking-[0.08em] text-vault-muted">
                  VISTA PREVIA
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <label
                  htmlFor="profile-avatar-url"
                  className="mb-2 block font-mono-custom text-xs tracking-[0.06em] text-vault-muted sm:text-[0.82rem]"
                >
                  URL DEL AVATAR
                </label>
                <input
                  ref={avatarRef}
                  id="profile-avatar-url"
                  name="avatar_url"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  value={values.avatar_url}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={avatarError ? "true" : "false"}
                  aria-describedby={`profile-avatar-help${avatarError ? " profile-avatar-error" : ""}`}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary disabled:opacity-60"
                  placeholder="https://ejemplo.com/avatar.png"
                  maxLength={AVATAR_URL_MAX_LENGTH}
                  disabled={isSubmitting}
                />
                <div className="mt-2 flex items-start justify-between gap-3">
                  <p id="profile-avatar-help" className="font-mono-custom text-[0.68rem] leading-relaxed text-vault-muted sm:text-xs">
                    Acepta URLs http:// o https://. Déjalo vacío para usar tu inicial.
                  </p>
                  <span className="shrink-0 font-mono-custom text-[0.68rem] text-vault-muted sm:text-xs">
                    {values.avatar_url.trim().length}/{AVATAR_URL_MAX_LENGTH}
                  </span>
                </div>
                {avatarError && (
                  <p id="profile-avatar-error" role="alert" className="mt-2 font-mono-custom text-xs leading-relaxed text-vault-red sm:text-[0.78rem]">
                    {avatarError}
                  </p>
                )}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <label
                  htmlFor="profile-bio"
                  className="block font-mono-custom text-xs tracking-[0.06em] text-vault-muted sm:text-[0.82rem]"
                >
                  BIOGRAFÍA
                </label>
                <span className="font-mono-custom text-[0.68rem] text-vault-muted sm:text-xs">
                  {values.bio.length}/{BIO_MAX_LENGTH}
                </span>
              </div>
              <textarea
                ref={bioRef}
                id="profile-bio"
                name="bio"
                rows={5}
                value={values.bio}
                onChange={handleChange}
                onBlur={handleBlur}
                aria-invalid={bioError ? "true" : "false"}
                aria-describedby={`profile-bio-help${bioError ? " profile-bio-error" : ""}`}
                className="w-full min-h-32 resize-y border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary disabled:opacity-60"
                placeholder="Cuenta qué tipo de juegos te gustan..."
                maxLength={BIO_MAX_LENGTH}
                disabled={isSubmitting}
              />
              <p id="profile-bio-help" className="mt-2 font-mono-custom text-[0.68rem] leading-relaxed text-vault-muted sm:text-xs">
                Opcional. Déjalo vacío para eliminar tu biografía.
              </p>
              {bioError && (
                <p id="profile-bio-error" role="alert" className="mt-2 font-mono-custom text-xs leading-relaxed text-vault-red sm:text-[0.78rem]">
                  {bioError}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="profile-visibility"
                className="mb-2 block font-mono-custom text-xs tracking-[0.06em] text-vault-muted sm:text-[0.82rem]"
              >
                VISIBILIDAD DEL PERFIL
              </label>
              <select
                ref={visibilityRef}
                id="profile-visibility"
                name="profile_visibility"
                value={values.profile_visibility}
                onChange={handleChange}
                onBlur={handleBlur}
                aria-invalid={visibilityError ? "true" : "false"}
                aria-describedby={`profile-visibility-help${visibilityError ? " profile-visibility-error" : ""}`}
                className="w-full min-h-11 cursor-pointer border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors focus:border-vault-primary disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSubmitting}
              >
                <option value="public">Pública</option>
                <option value="private">Privada</option>
              </select>
              <p id="profile-visibility-help" className="mt-2 font-mono-custom text-[0.68rem] leading-relaxed text-vault-muted sm:text-xs">
                {values.profile_visibility === "private"
                  ? "Solo tú podrás ver tu biografía y estadísticas. Otras personas verán únicamente los datos básicos."
                  : "Tu biografía y estadísticas estarán visibles para otras personas."}
              </p>
              {visibilityError && (
                <p id="profile-visibility-error" role="alert" className="mt-2 font-mono-custom text-xs leading-relaxed text-vault-red sm:text-[0.78rem]">
                  {visibilityError}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="reviewed-games-visibility" className="mb-2 block font-mono-custom text-xs tracking-[0.06em] text-vault-muted sm:text-[0.82rem]">VISIBILIDAD DE LOS JUEGOS RESEÑADOS</label>
              <select id="reviewed-games-visibility" name="reviewed_games_visibility" value={values.reviewed_games_visibility} onChange={handleChange} onBlur={handleBlur} className="w-full min-h-11 cursor-pointer border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors focus:border-vault-primary" disabled={isSubmitting}>
                <option value="public">Pública</option>
                <option value="private">Privada</option>
              </select>
              <p className="mt-2 font-mono-custom text-[0.68rem] leading-relaxed text-vault-muted sm:text-xs">{values.reviewed_games_visibility === "private" ? "Los visitantes solo verán que esta sección es privada." : "Los visitantes podrán ver tus juegos reseñados."}</p>
            </div>

            <div className="min-h-6" aria-live="polite">
              {formError && (
                <p role="alert" className="font-mono-custom text-xs leading-relaxed text-vault-red sm:text-[0.78rem]">
                  {formError}
                </p>
              )}
              {!formError && successMessage && (
                <output aria-live="polite" className="block font-mono-custom text-xs leading-relaxed text-vault-green sm:text-[0.78rem]">
                  {successMessage}
                </output>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={handleCancel}
                disabled={isSubmitting}
                className="inline-flex items-center justify-center border border-vault-border px-4 py-2.5 font-mono-custom text-[0.72rem] tracking-[0.06em] text-vault-muted transition-colors hover:border-vault-text hover:text-vault-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary disabled:cursor-not-allowed disabled:opacity-60 sm:text-[0.8rem]"
              >
                CANCELAR
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !hasChanges}
                aria-busy={isSubmitting}
                className="inline-flex items-center justify-center border border-vault-primary bg-vault-primary px-5 py-2.5 font-mono-custom text-[0.72rem] tracking-[0.06em] text-vault-bg transition-all hover:shadow-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary disabled:cursor-not-allowed disabled:opacity-60 sm:text-[0.8rem]"
              >
                {isSubmitting ? "GUARDANDO..." : "GUARDAR CAMBIOS"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
