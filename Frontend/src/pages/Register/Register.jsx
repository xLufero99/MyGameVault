import { useState } from 'react';
import { Link } from 'react-router';

const USERNAME_MIN = 3;
const USERNAME_MAX = 30;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getRegisterErrors(values) {
  const errors = {};
  const username = values.username.trim();
  const email = values.email.trim();

  if (!username) errors.username = 'Escribe un nombre de usuario.';
  else if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
    errors.username = `El nombre de usuario debe tener entre ${USERNAME_MIN} y ${USERNAME_MAX} caracteres.`;
  }

  if (!email) errors.email = 'Escribe tu correo electrónico.';
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'Escribe un correo electrónico válido.';

  if (!values.password) errors.password = 'Escribe una contraseña.';
  else if (values.password.length < PASSWORD_MIN || values.password.length > PASSWORD_MAX) {
    errors.password = `La contraseña debe tener entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.`;
  }

  if (!values.confirmPassword) errors.confirmPassword = 'Confirma tu contraseña.';
  else if (values.password !== values.confirmPassword) errors.confirmPassword = 'Las contraseñas no coinciden.';

  return errors;
}

function Register() {
  const [values, setValues] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [touched, setTouched] = useState({
    username: false,
    email: false,
    password: false,
    confirmPassword: false,
  });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const errors = getRegisterErrors(values);
  const showError = (name) => (touched[name] || submitAttempted) ? errors[name] : '';

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setStatusMessage('');
  }

  function handleBlur(event) {
    const { name } = event.target;
    setTouched((current) => ({ ...current, [name]: true }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setSubmitAttempted(true);
    if (Object.keys(errors).length > 0) {
      setStatusMessage('');
      return;
    }
    setStatusMessage('La integración de autenticación todavía no está disponible.');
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
                Crea tu cuenta para guardar y organizar tu colección cuando el backend esté conectado.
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
                  id="register-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={values.username}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={showError('username') ? 'true' : 'false'}
                  aria-describedby={showError('username') ? 'register-username-error' : undefined}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="Tu nombre de usuario"
                  minLength={USERNAME_MIN}
                  maxLength={USERNAME_MAX}
                />
                {showError('username') && (
                  <p id="register-username-error" className="mt-2 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-red">
                    {showError('username')}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="register-email" className="mb-2 block font-mono-custom text-xs sm:text-[0.82rem] tracking-[0.06em] text-vault-muted">
                  CORREO ELECTRÓNICO
                </label>
                <input
                  id="register-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={values.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={showError('email') ? 'true' : 'false'}
                  aria-describedby={showError('email') ? 'register-email-error' : undefined}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="correo@ejemplo.com"
                  maxLength={254}
                />
                {showError('email') && (
                  <p id="register-email-error" className="mt-2 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-red">
                    {showError('email')}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label htmlFor="register-password" className="block font-mono-custom text-xs sm:text-[0.82rem] tracking-[0.06em] text-vault-muted">
                    CONTRASEÑA
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="font-mono-custom text-[0.68rem] sm:text-xs text-vault-cyan hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                    aria-pressed={showPassword}
                    aria-controls="register-password register-confirm-password"
                    aria-label={showPassword ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
                  >
                    {showPassword ? 'OCULTAR' : 'MOSTRAR'}
                  </button>
                </div>
                <input
                  id="register-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={values.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={showError('password') ? 'true' : 'false'}
                  aria-describedby={showError('password') ? 'register-password-error' : 'register-password-help'}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="Mínimo 8 caracteres"
                  minLength={PASSWORD_MIN}
                  maxLength={PASSWORD_MAX}
                />
                {showError('password') ? (
                  <p id="register-password-error" className="mt-2 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-red">
                    {showError('password')}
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
                  id="register-confirm-password"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={values.confirmPassword}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={showError('confirmPassword') ? 'true' : 'false'}
                  aria-describedby={showError('confirmPassword') ? 'register-confirm-password-error' : undefined}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="Repite tu contraseña"
                  minLength={PASSWORD_MIN}
                  maxLength={PASSWORD_MAX}
                />
                {showError('confirmPassword') && (
                  <p id="register-confirm-password-error" className="mt-2 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-red">
                    {showError('confirmPassword')}
                  </p>
                )}
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full min-h-12 border border-vault-primary bg-vault-primary px-4 py-3 font-mono-custom text-sm sm:text-[0.95rem] tracking-[0.08em] text-vault-bg transition-all hover:bg-vault-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-cyan"
                >
                  CREAR CUENTA
                </button>
              </div>
            </form>

            <div className="mt-5 min-h-6" aria-live="polite">
              {statusMessage && (
                <p className="font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-yellow">
                  {statusMessage}
                </p>
              )}
            </div>

            <p className="mt-4 font-mono-custom text-xs sm:text-[0.78rem] leading-relaxed text-vault-muted">
              ¿Ya tienes cuenta?{' '}
              <Link to="/login" className="text-vault-cyan hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">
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
          REGISTRO PENDIENTE DE BACKEND
        </p>
      </div>
    </div>
  );
}

export default Register;
