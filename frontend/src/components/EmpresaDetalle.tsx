import { useEffect, useState } from 'react';
import type { Empresa, ResumenFinanciero } from '../types';
import { fetchResumen } from '../services/api';
import { formatImporte } from '../lib/formatters';
import { ResumenChart } from './ResumenChart';

interface DatoGrafico {
  mes: number;
  ingresos: number;
  gastos: number;
}

interface EmpresaDetalleProps {
  empresa: Empresa;
  onBack: () => void;
}

const MESES_LABEL = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export function EmpresaDetalle({ empresa, onBack }: EmpresaDetalleProps) {
  const ahora = new Date();
  const [ejercicio, setEjercicio] = useState(ahora.getFullYear());
  const [mes, setMes] = useState(ahora.getMonth() + 1);
  const [ejercicioInput, setEjercicioInput] = useState(ejercicio);
  const [mesInput, setMesInput] = useState(mes);
  const [resumen, setResumen] = useState<ResumenFinanciero | null>(null);
  const [datosGrafico, setDatosGrafico] = useState<DatoGrafico[]>([]);
  const [loadingResumen, setLoadingResumen] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadingResumen(true);
    setError(null);

    fetchResumen(empresa.id, ejercicio, mes)
      .then(r => { if (!cancelled) setResumen(r); })
      .catch(err => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error desconocido');
        }
      })
      .finally(() => { if (!cancelled) setLoadingResumen(false); });

    return () => { cancelled = true; };
  }, [empresa.id, ejercicio, mes]);

  useEffect(() => {
    let cancelled = false;
    const meses = Array.from({ length: 12 }, (_, i) => i + 1);

    Promise.all(meses.map(m => fetchResumen(empresa.id, ejercicio, m)))
      .then(resultados => {
        if (cancelled) return;
        setDatosGrafico(resultados.map(r => ({
          mes: r.mes,
          ingresos: r.total_ingresos,
          gastos: r.total_gastos,
        })));
      })
      .catch(() => { /* el error del resumen principal ya se muestra */ });

    return () => { cancelled = true; };
  }, [empresa.id, ejercicio]);

  const hayCambiosPendientes = ejercicioInput !== ejercicio || mesInput !== mes;

  function handleBuscar() {
    setEjercicio(ejercicioInput);
    setMes(mesInput);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <button
            className="mb-2 text-sm text-blue-600 hover:underline"
            onClick={onBack}
          >
            ← Volver
          </button>
          <h2 className="text-2xl font-semibold text-gray-900">{empresa.nombre}</h2>
          <p className="text-sm text-gray-500">{empresa.nif} · {empresa.programa}</p>
        </div>

        <form
          className="flex items-end gap-2"
          onSubmit={e => { e.preventDefault(); handleBuscar(); }}
        >
          <label className="block">
            <span className="mb-1 block text-xs uppercase tracking-wide text-gray-500">
              Ejercicio
            </span>
            <input
              type="number"
              min={2000}
              max={2100}
              value={ejercicioInput}
              onChange={e => setEjercicioInput(parseInt(e.target.value, 10) || ejercicioInput)}
              className="w-24 rounded border px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs uppercase tracking-wide text-gray-500">
              Mes
            </span>
            <select
              value={mesInput}
              onChange={e => setMesInput(parseInt(e.target.value, 10))}
              className="rounded border px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {MESES_LABEL.map((label, i) => (
                <option key={i + 1} value={i + 1}>{label}</option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={!hayCambiosPendientes || loadingResumen}
            className="rounded bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loadingResumen ? 'Buscando...' : 'Buscar'}
          </button>
        </form>
      </div>

      <div className="rounded bg-gray-50 px-3 py-2 text-sm text-gray-600">
        Mostrando: <span className="font-medium text-gray-900">
          {MESES_LABEL[mes - 1]} de {ejercicio}
        </span>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          No se pudo cargar el resumen: {error}
        </div>
      )}

      {loadingResumen ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-gray-200" />
          ))}
        </div>
      ) : resumen ? (
        <>
          {resumen.total_ingresos === 0 && resumen.total_gastos === 0 && (
            <div className="rounded-lg border border-dashed border-gray-300 bg-white p-4 text-sm text-gray-500">
              Sin movimientos registrados en este periodo.
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <KpiCard
              label="Ingresos"
              valor={resumen.total_ingresos}
              color="emerald"
            />
            <KpiCard
              label="Gastos"
              valor={resumen.total_gastos}
              color="red"
            />
            <KpiCard
              label="Resultado"
              valor={resumen.resultado}
              color={resumen.resultado >= 0 ? 'blue' : 'red'}
            />
          </div>

          {datosGrafico.length > 0 && <ResumenChart datos={datosGrafico} />}
        </>
      ) : null}
    </div>
  );
}

interface KpiCardProps {
  label: string;
  valor: number;
  color: 'emerald' | 'red' | 'blue';
}

const COLOR_CLASSES: Record<KpiCardProps['color'], string> = {
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  red: 'border-red-200 bg-red-50 text-red-800',
  blue: 'border-blue-200 bg-blue-50 text-blue-800',
};

function KpiCard({ label, valor, color }: KpiCardProps) {
  return (
    <div className={`rounded-lg border p-4 ${COLOR_CLASSES[color]}`}>
      <p className="text-xs font-medium uppercase tracking-wide">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{formatImporte(valor)}</p>
    </div>
  );
}
