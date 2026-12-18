import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { User, Lock, Eye, EyeOff, UtensilsCrossed } from 'lucide-react';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export function Login() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem('mayel-remember-user')));
  const [user, setUser] = useState(() => localStorage.getItem('mayel-remember-user') || '');
  const [password, setPassword] = useState('');
  const [isRecovering, setIsRecovering] = useState(false);
  const [recoverUser, setRecoverUser] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSendingRecovery, setIsSendingRecovery] = useState(false);
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [accountUsername, setAccountUsername] = useState('Mayel');

  useEffect(() => {
    fetch(`${API_URL}/api/auth/username`)
      .then((response) => response.ok ? response.json() : null)
      .then((result) => { if (result?.username) setAccountUsername(result.username); })
      .catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Usuario o contraseña incorrectos.');
      localStorage.setItem('mayel-session', JSON.stringify({ user: result.user, loggedAt: new Date().toISOString() }));

    if (rememberMe && user) {
      localStorage.setItem('mayel-remember-user', user);
    } else {
      localStorage.removeItem('mayel-remember-user');
    }

      navigate('/dashboard');
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'No se pudo iniciar sesión.');
    }
  };

  const handleRecoverPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSendingRecovery(true);
    setStatusMessage('');

    try {
      const response = await fetch(`${API_URL}/api/auth/recover-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: recoverUser }),
      });
      const result = await response.json().catch(() => null);

      if (!response.ok) throw new Error(result?.message || 'No se pudo procesar la recuperacion.');

      setStatusMessage(result?.message || 'Solicitud enviada.');
      setRecoverUser('');
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'No se pudo procesar la recuperacion.');
    } finally {
      setIsSendingRecovery(false);
    }
  };

  const handleResetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatusMessage('');
    try {
      const response = await fetch(`${API_URL}/api/auth/reset-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, password: newPassword }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'No se pudo cambiar la contraseña.');
      window.history.replaceState({}, '', '/');
      setResetToken('');
      setStatusMessage('Contraseña actualizada. Ya puedes iniciar sesión.');
      setNewPassword('');
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'No se pudo cambiar la contraseña.');
    }
  };

  return (
    <div className="min-h-screen bg-[#1F1F1F] flex">
      {/* Left side - Image */}
      <div className="w-1/2 relative overflow-hidden">
        <ImageWithFallback
          src="https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200"
          alt="Comida mexicana"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#1F1F1F]"></div>
      </div>

      {/* Right side - Login form */}
      <div className="w-1/2 flex items-center justify-center px-12">
        <div className="w-full max-w-md bg-[#F5F3ED] rounded-lg p-8">
          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mb-4 shadow-lg">
              <UtensilsCrossed className="w-10 h-10 text-[#2E5D3E]" />
            </div>
            <h1 className="text-[#FF7000] text-3xl font-semibold italic" translate="no">Mayel</h1>
            <p className="text-[#2E5D3E] text-sm">COCINA ECONÓMICA</p>
          </div>

          <h2 className="text-center text-[#2E5D3E] text-xl mb-6">
            {resetToken ? 'Crear nueva contraseña' : isRecovering ? 'Recuperar contraseña' : 'Iniciar sesión'}
          </h2>
          <p className="text-center text-gray-600 text-sm mb-8">
            {resetToken ? 'Elige una contraseña nueva para tu cuenta.' : isRecovering
              ? `Escribe ${accountUsername} o el Gmail configurado para recibir el enlace de recuperación`
              : 'Ingresa tus credenciales para continuar'}
          </p>

          {resetToken ? (
            <form onSubmit={handleResetPassword}>
              <div className="mb-4 flex items-center gap-2 bg-white rounded-lg px-4 py-3 border border-gray-300">
                <Lock className="w-5 h-5 text-gray-400" />
                <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Nueva contraseña (mínimo 6 caracteres)" className="flex-1 outline-none bg-transparent" />
              </div>
              {statusMessage && <p className="mb-4 text-sm text-[#2E5D3E]">{statusMessage}</p>}
              <button type="submit" className="w-full bg-[#2E5D3E] text-white py-3 rounded-lg">Guardar nueva contraseña</button>
            </form>
          ) : isRecovering ? (
            <form onSubmit={handleRecoverPassword}>
              <div className="mb-4">
                <div className="flex items-center gap-2 bg-white rounded-lg px-4 py-3 border border-gray-300">
                  <User className="w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    required
                    value={recoverUser}
                    onChange={(event) => setRecoverUser(event.target.value)}
                    placeholder={`${accountUsername} o tu Gmail configurado`}
                    className="flex-1 outline-none bg-transparent"
                  />
                </div>
              </div>

              {statusMessage && (
                <p className="mb-4 rounded-lg bg-white px-4 py-3 text-sm text-[#2E5D3E]">
                  {statusMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSendingRecovery || !recoverUser.trim()}
                className="w-full bg-[#2E5D3E] text-white py-3 rounded-lg hover:bg-[#3d7a52] transition-colors disabled:opacity-60"
              >
                {isSendingRecovery ? 'Enviando...' : 'Enviar instrucciones'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsRecovering(false);
                  setStatusMessage('');
                }}
                className="mt-4 w-full text-sm text-[#FF7000] hover:underline"
              >
                Volver a iniciar sesión
              </button>
            </form>
          ) : (
          <form onSubmit={handleLogin}>
            {/* Usuario */}
            <div className="mb-4">
              <div className="flex items-center gap-2 bg-white rounded-lg px-4 py-3 border border-gray-300">
                  <User className="w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  required
                  value={user}
                  onChange={(event) => setUser(event.target.value)}
                  placeholder="Usuario"
                  className="flex-1 outline-none bg-transparent"
                />
              </div>
            </div>

            {/* Contraseña */}
            <div className="mb-4">
              <div className="flex items-center gap-2 bg-white rounded-lg px-4 py-3 border border-gray-300">
                <Lock className="w-5 h-5 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Contraseña"
                  className="flex-1 outline-none bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {statusMessage && <p className="mb-4 rounded-lg bg-white px-4 py-3 text-sm text-red-700">{statusMessage}</p>}

            {/* Remember me */}
            <div className="flex items-center justify-between mb-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 accent-[#2E5D3E]"
                />
                <span className="text-sm text-gray-700">Recordarme</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setIsRecovering(true);
                  setRecoverUser(user);
                  setStatusMessage('');
                }}
                className="text-sm text-[#FF7000] hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>

            {/* Submit button */}
            <button
              type="submit"
              disabled={!user.trim() || !password.trim()}
              className="w-full bg-[#2E5D3E] text-white py-3 rounded-lg hover:bg-[#3d7a52] transition-colors"
            >
              Iniciar sesión
            </button>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
