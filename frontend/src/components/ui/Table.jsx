// Tabela. Em telas médias/grandes é uma tabela normal; no celular cada linha vira
// um cartão ("rótulo: valor"), sem rolagem horizontal. Colunas sem título
// (ex.: botões de ação) ficam no rodapé do cartão.
export default function Table({ columns, rows, rowKey = 'id', onRowClick }) {
  const colunasComTitulo = columns.filter((c) => c.header);
  const colunasDeAcao = columns.filter((c) => !c.header);

  function conteudo(col, row) {
    return col.render ? col.render(row) : row[col.key];
  }

  return (
    <>
      {/* celular */}
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li
            key={row[rowKey]}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={`rounded-xl border border-slate-200 bg-white p-4 ${
              onRowClick ? 'cursor-pointer active:bg-slate-50' : ''
            }`}
          >
            <dl className="space-y-2 text-sm">
              {colunasComTitulo.map((col) => (
                <div key={col.key} className="flex items-start justify-between gap-4">
                  <dt className="flex-shrink-0 text-slate-400">{col.header}</dt>
                  <dd className="min-w-0 break-words text-right text-slate-700">{conteudo(col, row) ?? '-'}</dd>
                </div>
              ))}
            </dl>
            {colunasDeAcao.length > 0 && (
              <div className="mt-3 flex items-center justify-end gap-3 border-t border-slate-100 pt-2 [&_button]:p-2">
                {colunasDeAcao.map((col) => (
                  <span key={col.key}>{conteudo(col, row)}</span>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      {/* tablet e computador */}
      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className="px-4 py-3 text-left font-semibold text-slate-600">
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {rows.map((row) => (
              <tr
                key={row[rowKey]}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={onRowClick ? 'cursor-pointer hover:bg-slate-50' : ''}
              >
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-3 text-slate-700">
                    {conteudo(col, row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
