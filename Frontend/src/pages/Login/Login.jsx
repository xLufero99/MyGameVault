import { useState } from 'react';
import { Link } from 'react-router';

function getLoginErrors(values) {
  const errors = {};
  if (!values.identifier.trim()) errors.identifier = 'Escribe tu usuario o correo.';
  if (!values.password) errors.password = 'Escribe tu contraseña.';
  return errors;
}

// Define the Login component

function Login() {
  const [values, setValues] = useState({ identifier: '', password: '' });
  const [touched, setTouched] = useState({ identifier: false, password: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const errors = getLoginErrors(values);
  const identifierError = (touched.identifier || submitAttempted) ? errors.identifier : '';
  const passwordError = (touched.password || submitAttempted) ? errors.password : '';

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
                Accede para gestionar tu colección cuando la autenticación esté disponible.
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
                  id="login-identifier"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  value={values.identifier}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={identifierError ? 'true' : 'false'}
                  aria-describedby={identifierError ? 'login-identifier-error' : undefined}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="tu_usuario o correo@ejemplo.com"
                  maxLength={254}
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
                    className="font-mono-custom text-[0.68rem] sm:text-xs text-vault-cyan hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary"
                    aria-pressed={showPassword}
                    aria-controls="login-password"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? 'OCULTAR' : 'MOSTRAR'}
                  </button>
                </div>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={values.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={passwordError ? 'true' : 'false'}
                  aria-describedby={passwordError ? 'login-password-error' : undefined}
                  className="w-full min-h-11 border border-vault-border bg-vault-card2 px-3 py-3 font-mono-custom text-base text-vault-text outline-none transition-colors placeholder:text-vault-muted/70 focus:border-vault-primary"
                  placeholder="Tu contraseña"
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
                  className="w-full min-h-12 border border-vault-primary bg-vault-primary px-4 py-3 font-mono-custom text-sm sm:text-[0.95rem] tracking-[0.08em] text-vault-bg transition-all hover:bg-vault-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-cyan"
                >
                  ENTRAR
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
              ¿No tienes cuenta?{' '}
              <Link to="/register" className="text-vault-cyan hover:text-vault-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-primary">
                Crear cuenta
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
          ACCESO SEGURO PENDIENTE DE BACKEND
        </p>
      </div>
    </div>
  );
}


// Export the Login component as the default export of this module

export default Login;
