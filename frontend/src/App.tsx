import { useState } from 'react';
import { EmpresaSelector } from './components/EmpresaSelector';
import { login } from './services/api';
import type { Empresa } from './types';

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));
  const [selected, setSelected] = useState<Empresa | null>(null);

  if (!token) {
    return <LoginScreen onLogin={setToken} />;
  }

  return (
    <div className="mx-auto max-w-5xl p-6">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-gray-900">DAEM Prueba</h1>
        <button
          className="rounded border px-3 py-1 text-sm text-gray-600 hover:bg-gray-100"
          onClick={() => {
            localStorage.removeItem('token');
            setToken(null);
            setSelected(null);
          }}
        >
          Cerrar sesión
        </button>
      </header>

      {!selected ? (
        <>
          <h2 className="mb-4 text-lg font-medium text-gray-800">Selecciona una empresa</h2>
          <EmpresaSelector onSelect={setSelected} />
        </>
      ) : (
        <div className="rounded-lg border bg-white p-6 shadow-sm">
          <button
            className="mb-4 text-sm text-blue-600 hover:underline"
            onClick={() => setSelected(null)}
          >
            ← Volver
          </button>
          <h2 className="text-xl font-semibold text-gray-900">{selected.nombre}</h2>
          <p className="text-sm text-gray-500">{selected.nif} · {selected.programa}</p>
          <p className="mt-4 text-sm text-gray-600">
            (Detalle de la empresa: pendiente de conectar al endpoint de resumen.)
          </p>
        </div>
      )}
    </div>
  );
}

function LoginScreen({ onLogin }: { onLogin: (token: string) => void }) {
  const [email, setEmail] = useState('admin@daem.es');
  const [password, setPassword] = useState('test1234');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const token = await login(email, password);
      onLogin(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-lg border bg-white p-6 shadow-sm">
        <h1 className="mb-4 text-xl font-semibold text-gray-900">Iniciar sesión</h1>
        <label className="mb-3 block">
          <span className="mb-1 block text-sm text-gray-700">Email</span>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full rounded border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </label>
        <label className="mb-4 block">
          <span className="mb-1 block text-sm text-gray-700">Contraseña</span>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="w-full rounded border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </label>
        {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-blue-600 px-3 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
