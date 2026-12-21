import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { getLocationFrom, sanitizeReturnTo } from "../../utils/authNavigation";

const IDENTIFIER_MIN = 3;
const IDENTIFIER_MAX = 255;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const chestAudio = typeof Audio !== "undefined" ? new Audio("/cofre.m4a") : null;

function getLoginErrors(values) {
  const errors = {};
  const identifier = values.identifier.trim();
  if (!identifier) errors.identifier = "Escribe tu usuario o correo.";
  else if (identifier.length < IDENTIFIER_MIN || identifier.length > IDENTIFIER_MAX) {
    errors.identifier = `El usuario o correo debe tener entre ${IDENTIFIER_MIN} y ${IDENTIFIER_MAX} caracteres.`;
  }
  if (!values.password) errors.password = "Escribe tu contraseña.";
  else if (values.password.length < PASSWORD_MIN || values.password.length > PASSWORD_MAX) {
    errors.password = `La contraseña debe tener entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.`;
  }
  return errors;
}

function focusLoginError(errors, requestFocus) {
  requestFocus(errors.identifier ? "identifier" : "password");
}

function loginErrorState(error) {
  const fieldErrors = error?.fieldErrors && typeof error.fieldErrors === "object" ? error.fieldErrors : {};
  return {
    fieldErrors,
    formError: Object.keys(fieldErrors).length ? "" : (error?.message || "No se pudo iniciar sesión. Inténtalo de nuevo."),
  };
}

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const toast = useToast();
  const [values, setValues] = useState({ identifier: "", password: "" });
  const [touched, setTouched] = useState({ identifier: false, password: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isChestOpen, setIsChestOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState(() =>
    typeof location.state?.message === "string" ? location.state.message : "",
  );
  const fromLocation = getLocationFrom(location.state?.from);
  const returnTo = sanitizeReturnTo(fromLocation || location.state?.from);
  const identifierRef = useRef(null);
  const passwordRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const pendingFocusRef = useRef("");
  const focusTimerRef = useRef(null);

  const localErrors = getLoginErrors(values);
  const identifierError = fieldErrors.identifier || ((touched.identifier || submitAttempted) ? localErrors.identifier : "");
  const passwordError = fieldErrors.password || ((touched.password || submitAttempted) ? localErrors.password : "");

  useEffect(() => () => {
    window.clearTimeout(focusTimerRef.current);
  }, []);

  function requestFocus(target) {
    pendingFocusRef.current = target;
  }

  function focusPending() {
    const target = pendingFocusRef.current;
    if (!target) return;
    pendingFocusRef.current = "";
    window.clearTimeout(focusTimerRef.current);
    focusTimerRef.current = window.setTimeout(() => {
      focusTimerRef.current = null;
      const targetRef = target === "identifier" ? identifierRef : passwordRef;
      targetRef.current?.focus();
    }, 0);
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFormError("");
    setFieldErrors((current) => (current[name] ? { ...current, [name]: "" } : current));
  }

  function handleBlur(event) {
    const { name } = event.target;
    setTouched((current) => ({ ...current, [name]: true }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmittingRef.current) return;
    setSubmitAttempted(true);
    setFormError("");
    setSuccessMessage("");
    setFieldErrors({});
    if (Object.keys(localErrors).length > 0) {
      focusLoginError(localErrors, requestFocus);
      focusPending();
      return;
    }
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    const pendingAudio = chestAudio;
    if (pendingAudio) {
      pendingAudio.currentTime = 0;
      pendingAudio.muted = true;
      pendingAudio.play().catch(() => {});
    }
    try {
      await login({ identifier: values.identifier.trim(), password: values.password });
      toast.success("Sesión iniciada.", { dedupeKey: "auth-login" });
      setIsChestOpen(true);
      if (pendingAudio) pendingAudio.muted = false;
      window.setTimeout(() => navigate(returnTo, { replace: true }), 1000);
    } catch (error) {
      if (pendingAudio) {
        pendingAudio.pause();
        pendingAudio.currentTime = 0;
        pendingAudio.muted = false;
      }
      const nextError = loginErrorState(error);
      setFieldErrors(nextError.fieldErrors);
      setFormError(nextError.formError);
      if (Object.keys(nextError.fieldErrors).length) focusLoginError(nextError.fieldErrors, requestFocus);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      focusPending();
    }
  }

  return (
    <div className="px-4 py-10 sm:py-14">
      <div className="mx-auto w-full max-w-[460px]">
        <div className="border border-vault-primary bg-vault-card shadow-[0_0_30px_rgba(224,64,251,0.16)]">
          <div className="flex items-center justify-between gap-4 border-b border-vault-primary/30 bg-vault-primary/10 px-4 py-3">
            <div className="flex items-center gap-2" aria-hidden="true">
              <span className="h-2.5 w-2.5 bg-vault-red" />
              <span className="h-2.5 w-2.5 bg-vault-yellow" />
              <span className="h-2.5 w-2.5 bg-vault-green" />
            </div>
            <p className="font-mono-custom text-[0.62rem] sm:text-xs tracking-[0.08em] text-vault-primary">
              MYGAMEVAULT_AUTH.exe
            </p>
            <div className="w-10" aria-hidden="true" />
          </div>

          <div className="p-5 sm:p-7">
            <p className="mb-5 font-mono-custom text-[0.68rem] sm:text-xs leading-relaxed text-vault-muted">
              &gt; SISTEMA LISTO. INICIA SESIÓN CON TU CUENTA.
            </p>

            <div className="mb-7 text-center">
              <p className="font-mono-custom text-[0.65rem] sm:text-xs tracking-[0.08em] text-vault-cyan">
                TU BIBLIOTECA GAMER
              </p>
              <h1 className="mt-3 font-pixel text-vault-primary glow-primary text-[1.1rem] sm:text-[1.35rem] leading-[1.7] tracking-[0.04em]">
                MYGAME
                <br />
                VAULT
              </h1>
              <p className="mt-3 font-mono-custom text-xs sm:text-[0.8rem] leading-relaxed text-vault-muted">
                Accede para gestionar tu colección.
              </p>
            </div>

            <div className="mb-6 grid grid-cols-2 border border-vault-border">
              <div className="bg-vault-primary px-3 py-3 text-center font-mono-custom text-[0.72rem] sm:text-[0.8rem] tracking-[0.06em] text-vault-bg">
                INICIAR SESIÓN
              </div>
              <Link
                to="/register"
                className="px-3 py-3 text-center font-mono-custom text-[0.72rem] sm:text-[0.8rem] tracking-[0.06em] text-vault-muted hover:text-vault-text hover:bg-vault-card2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
              >
                CREAR CUENTA
              </Link>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <div>
                <label htmlFor="login-identifier" className="mb-2 block font-mono-custom text-xs sm:text-[0.82rem] tracking-[0.06em] text-vault-muted">
                  USUARIO O CORREO
                </label>
                <input
                  ref={identifierRef}
                  id="login-identifier"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  value={values.identifier}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={identifierError ? "true" : "false"}
                  aria-describedby={identifierError ? "login-identifier-error" : undefined}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="tu_usuario o correo@ejemplo.com"
                  maxLength={IDENTIFIER_MAX}
                  disabled={isSubmitting}
                />
                {identifierError && (
                  <p id="login-identifier-error" className="mt-2 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-red">
                    {identifierError}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label htmlFor="login-password" className="block font-mono-custom text-xs sm:text-[0.82rem] tracking-[0.06em] text-vault-muted">
                    CONTRASEÑA
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="font-mono-custom text-[0.68rem] sm:text-xs text-vault-cyan hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary disabled:opacity-60"
                    aria-pressed={showPassword}
                    aria-controls="login-password"
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    disabled={isSubmitting}
                  >
                    {showPassword ? "OCULTAR" : "MOSTRAR"}
                  </button>
                </div>
                <input
                  ref={passwordRef}
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={values.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={passwordError ? "true" : "false"}
                  aria-describedby={passwordError ? "login-password-error" : undefined}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="Tu contraseña"
                  maxLength={PASSWORD_MAX}
                  disabled={isSubmitting}
                />
                {passwordError && (
                  <p id="login-password-error" className="mt-2 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-red">
                    {passwordError}
                  </p>
                )}
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                  aria-label={isChestOpen ? "Cofre abierto" : "Entrar"}
                  className="login-chest-button mx-auto block w-full max-w-[12rem] md:max-w-[14rem] border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-vault-primary disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <img
                    src={isChestOpen ? "/abierto.webp" : "/cerrado.webp"}
                    alt={isChestOpen ? "Cofre abierto" : "Entrar"}
                    className="mx-auto h-auto w-full object-contain"
                    width="1088"
                    height="923"
                    style={{ imageRendering: "pixelated" }}
                  />
                </button>
              </div>
            </form>

            <div className="mt-5 min-h-6" aria-live="polite">
              {formError && (
                <p className="font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-red">
                  {formError}
                </p>
              )}
              {!formError && successMessage && (
                <p className="font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-green">
                  {successMessage}
                </p>
              )}
            </div>

            <p className="mt-4 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-muted">
              ¿No tienes cuenta?{" "}
              <Link to="/register" state={fromLocation ? { from: fromLocation } : undefined} className="text-vault-cyan hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">
                Crear cuenta
              </Link>
            </p>
            <p className="mt-3 text-center font-mono-custom text-xs text-vault-muted">
              ¿Olvidaste la contraseña?{" "}
              <Link to="/forgot-password" className="text-vault-cyan hover:text-vault-primary transition-colors">
                Recuperar
              </Link>
            </p>

            <div className="mt-6 border-t border-vault-border pt-4">
              <Link
                to="/"
                className="font-mono-custom text-[0.68rem] sm:text-xs tracking-[0.04em] text-vault-muted hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
              >
                &lt; VOLVER AL INICIO
              </Link>
            </div>
          </div>
        </div>

        <p className="mt-4 text-center font-pixel text-[0.45rem] sm:text-[0.52rem] tracking-[0.08em] text-vault-muted/60">
          ACCESO SEGURO
        </p>
      </div>
    </div>
  );
}

export default Login;
