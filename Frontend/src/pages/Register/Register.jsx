import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { getLocationFrom } from "../../utils/authNavigation";

const USERNAME_MIN = 3;
const USERNAME_MAX = 30;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const chestCloseAudio = typeof Audio !== "undefined" ? new Audio("/cofre%20cerrandose%20.m4a") : null;

function isValidEmail(value) {
  if (!value) return false;
  for (const character of value) {
    if (character.trim() === "") return false;
  }
  const atIndex = value.indexOf("@");
  if (atIndex < 1 || atIndex !== value.lastIndexOf("@")) return false;
  const domain = value.slice(atIndex + 1);
  const dotIndex = domain.lastIndexOf(".");
  return dotIndex > 0 && dotIndex < domain.length - 1;
}

function getRegisterErrors(values) {
  const errors = {};
  const username = values.username.trim();
  const email = values.email.trim();

  if (!username) errors.username = "Escribe un nombre de usuario.";
  else if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
    errors.username = `El nombre de usuario debe tener entre ${USERNAME_MIN} y ${USERNAME_MAX} caracteres.`;
  }

  if (!email) errors.email = "Escribe tu correo electrónico.";
  else if (!isValidEmail(email)) errors.email = "Escribe un correo electrónico válido.";

  if (!values.password) errors.password = "Escribe una contraseña.";
  else if (values.password.length < PASSWORD_MIN || values.password.length > PASSWORD_MAX) {
    errors.password = `La contraseña debe tener entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.`;
  }

  if (!values.confirmPassword) errors.confirmPassword = "Confirma tu contraseña.";
  else if (values.password !== values.confirmPassword) errors.confirmPassword = "Las contraseñas no coinciden.";

  return errors;
}

function startChestCloseAudio() {
  if (!chestCloseAudio) return;
  chestCloseAudio.pause();
  chestCloseAudio.currentTime = 0;
  chestCloseAudio.muted = true;
  chestCloseAudio.play().catch(() => {});
}

function playChestCloseAudio() {
  if (!chestCloseAudio) return;
  chestCloseAudio.muted = false;
  chestCloseAudio.currentTime = 0;
  chestCloseAudio.play().catch(() => {});
}

function stopChestCloseAudio() {
  if (!chestCloseAudio) return;
  chestCloseAudio.pause();
  chestCloseAudio.currentTime = 0;
  chestCloseAudio.muted = false;
}

function getRegisterErrorState(error) {
  const fieldErrors = error?.fieldErrors && typeof error.fieldErrors === "object" ? error.fieldErrors : {};
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  return {
    fieldErrors,
    formError: hasFieldErrors ? "" : (error?.message || "No se pudo crear la cuenta. Inténtalo de nuevo."),
    hasFieldErrors,
  };
}

function RegisterPasswordFields({ showPassword, setShowPassword, passwordRef, confirmPasswordRef, values, handleChange, handleBlur, passwordError, confirmPasswordError, isSubmitting }) {
  return (
    <>
              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label htmlFor="register-password" className="block font-mono-custom text-xs sm:text-[0.82rem] tracking-[0.06em] text-vault-muted">
                    CONTRASEÑA
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="font-mono-custom text-[0.68rem] sm:text-xs text-vault-cyan hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary disabled:opacity-60"
                    aria-pressed={showPassword}
                    aria-controls="register-password register-confirm-password"
                    aria-label={showPassword ? "Ocultar contraseñas" : "Mostrar contraseñas"}
                    disabled={isSubmitting}
                  >
                    {showPassword ? "OCULTAR" : "MOSTRAR"}
                  </button>
                </div>
                <input
                  ref={passwordRef}
                  id="register-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={values.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={passwordError ? "true" : "false"}
                  aria-describedby={passwordError ? "register-password-error" : "register-password-help"}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="Mínimo 8 caracteres"
                  minLength={PASSWORD_MIN}
                  maxLength={PASSWORD_MAX}
                  disabled={isSubmitting}
                />
                {passwordError ? (
                  <p id="register-password-error" className="mt-2 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-red">
                    {passwordError}
                  </p>
                ) : (
                  <p id="register-password-help" className="mt-2 font-mono-custom text-[0.68rem] sm:text-xs leading-relaxed text-vault-muted">
                    Entre 8 y 128 caracteres.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="register-confirm-password" className="mb-2 block font-mono-custom text-xs sm:text-[0.82rem] tracking-[0.06em] text-vault-muted">
                  CONFIRMAR CONTRASEÑA
                </label>
                <input
                  ref={confirmPasswordRef}
                  id="register-confirm-password"
                  name="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={values.confirmPassword}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={confirmPasswordError ? "true" : "false"}
                  aria-describedby={confirmPasswordError ? "register-confirm-password-error" : undefined}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="Repite tu contraseña"
                  minLength={PASSWORD_MIN}
                  maxLength={PASSWORD_MAX}
                  disabled={isSubmitting}
                />
                {confirmPasswordError && (
                  <p id="register-confirm-password-error" className="mt-2 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-red">
                    {confirmPasswordError}
                  </p>
                )}
              </div>
    </>
  );
}

function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const { register } = useAuth();
  const toast = useToast();
  const fromLocation = getLocationFrom(location.state?.from);
  const [values, setValues] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [touched, setTouched] = useState({
    username: false,
    email: false,
    password: false,
    confirmPassword: false,
  });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isChestClosed, setIsChestClosed] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const usernameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const pendingFocusRef = useRef("");
  const focusTimerRef = useRef(null);

  const localErrors = getRegisterErrors(values);
  const mergedError = (name) => fieldErrors[name] || ((touched[name] || submitAttempted) ? localErrors[name] : "");
  const usernameError = mergedError("username");
  const emailError = mergedError("email");
  const passwordError = mergedError("password");
  const confirmPasswordError = mergedError("confirmPassword");

  useEffect(() => () => window.clearTimeout(focusTimerRef.current), []);

  function focusPending() {
    const target = pendingFocusRef.current;
    if (!target) return;
    pendingFocusRef.current = "";
    window.clearTimeout(focusTimerRef.current);
    focusTimerRef.current = window.setTimeout(() => {
      focusTimerRef.current = null;
      const refs = {
        username: usernameRef,
        email: emailRef,
        password: passwordRef,
        confirmPassword: confirmPasswordRef,
      };
      refs[target]?.current?.focus();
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

  function requestFocus(errors) {
    if (errors.username) pendingFocusRef.current = "username";
    else if (errors.email) pendingFocusRef.current = "email";
    else if (errors.password) pendingFocusRef.current = "password";
    else if (errors.confirmPassword) pendingFocusRef.current = "confirmPassword";
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmittingRef.current) return;
    setSubmitAttempted(true);
    setFormError("");
    setFieldErrors({});
    if (Object.keys(localErrors).length > 0) {
      requestFocus(localErrors);
      focusPending();
      return;
    }
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    startChestCloseAudio();
    try {
      await register({
        email: values.email.trim(),
        username: values.username.trim(),
        password: values.password,
      });
      setIsChestClosed(true);
      playChestCloseAudio();
      toast.success("Cuenta creada. Inicia sesión para continuar.", { dedupeKey: "auth-register" });
      window.setTimeout(() => {
        navigate("/login", {
          replace: true,
          state: fromLocation ? { from: fromLocation } : null,
        });
      }, 1000);
    } catch (error) {
      stopChestCloseAudio();
      const nextError = getRegisterErrorState(error);
      setFieldErrors(nextError.fieldErrors);
      setFormError(nextError.formError);
      if (nextError.hasFieldErrors) requestFocus(nextError.fieldErrors);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      focusPending();
    }
  }

  return (
    <div className="px-4 py-10 sm:py-14">
      <div className="mx-auto w-full max-w-[480px]">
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
              &gt; NUEVA CUENTA. COMPLETA TUS DATOS PARA REGISTRARTE.
            </p>

            <div className="mb-7 text-center">
              <p className="font-mono-custom text-[0.65rem] sm:text-xs tracking-[0.08em] text-vault-cyan">
                CREA TU PERFIL
              </p>
              <h1 className="mt-3 font-pixel text-vault-primary glow-primary text-[1.1rem] sm:text-[1.35rem] leading-[1.7] tracking-[0.04em]">
                MYGAME
                <br />
                VAULT
              </h1>
              <p className="mt-3 font-mono-custom text-xs sm:text-[0.8rem] leading-relaxed text-vault-muted">
                Crea tu cuenta para guardar y organizar tu colección.
              </p>
            </div>

            <div className="mb-6 grid grid-cols-2 border border-vault-border">
              <Link
                to="/login"
                className="px-3 py-3 text-center font-mono-custom text-[0.72rem] sm:text-[0.8rem] tracking-[0.06em] text-vault-muted hover:text-vault-text hover:bg-vault-card2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
              >
                INICIAR SESIÓN
              </Link>
              <div className="bg-vault-primary px-3 py-3 text-center font-mono-custom text-[0.72rem] sm:text-[0.8rem] tracking-[0.06em] text-vault-bg">
                CREAR CUENTA
              </div>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <div>
                <label htmlFor="register-username" className="mb-2 block font-mono-custom text-xs sm:text-[0.82rem] tracking-[0.06em] text-vault-muted">
                  NOMBRE DE USUARIO
                </label>
                <input
                  ref={usernameRef}
                  id="register-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={values.username}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={usernameError ? "true" : "false"}
                  aria-describedby={usernameError ? "register-username-error" : undefined}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="Tu nombre de usuario"
                  minLength={USERNAME_MIN}
                  maxLength={USERNAME_MAX}
                  disabled={isSubmitting}
                />
                {usernameError && (
                  <p id="register-username-error" className="mt-2 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-red">
                    {usernameError}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="register-email" className="mb-2 block font-mono-custom text-xs sm:text-[0.82rem] tracking-[0.06em] text-vault-muted">
                  CORREO ELECTRÓNICO
                </label>
                <input
                  ref={emailRef}
                  id="register-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={values.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={emailError ? "true" : "false"}
                  aria-describedby={emailError ? "register-email-error" : undefined}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="correo@ejemplo.com"
                  maxLength={254}
                  disabled={isSubmitting}
                />
                {emailError && (
                  <p id="register-email-error" className="mt-2 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-red">
                    {emailError}
                  </p>
                )}
              </div>

              <RegisterPasswordFields showPassword={showPassword} setShowPassword={setShowPassword} passwordRef={passwordRef} confirmPasswordRef={confirmPasswordRef} values={values} handleChange={handleChange} handleBlur={handleBlur} passwordError={passwordError} confirmPasswordError={confirmPasswordError} isSubmitting={isSubmitting} />
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                  aria-label={isChestClosed ? "Cuenta creada" : "Crear cuenta"}
                  className="login-chest-button mx-auto block w-full max-w-[12rem] md:max-w-[14rem] border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-vault-primary disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <img
                    src={isChestClosed ? "/crear_cerrado.webp" : "/crear_abierto.webp"}
                    alt={isChestClosed ? "Cuenta creada" : "Crear cuenta"}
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
            </div>

            <p className="mt-4 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-muted">
              ¿Ya tienes cuenta?{" "}
              <Link to="/login" state={fromLocation ? { from: fromLocation } : undefined} className="text-vault-cyan hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">
                Iniciar sesión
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
          REGISTRO SEGURO
        </p>
      </div>
    </div>
  );
}

export default Register;
