import Button from './Button.jsx';

export default function Pagination({ total, limit, offset, onChange }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const currentPage = Math.floor(offset / limit) + 1;

  return (
    <div className="flex flex-col gap-3 px-1 py-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
      <span>
        {total} registro(s) - página {currentPage} de {totalPages}
      </span>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button variant="secondary" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>
          Anterior
        </Button>
        <Button variant="secondary" disabled={currentPage >= totalPages} onClick={() => onChange(offset + limit)}>
          Próxima
        </Button>
      </div>
    </div>
  );
}
