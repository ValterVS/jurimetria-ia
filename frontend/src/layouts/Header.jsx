export default function Header({ title, subtitle, actions }) {
  return (
    <header className="flex flex-col gap-3 border-b border-slate-200 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-5">
      <div className="min-w-0">
        <h1 className="break-words text-lg font-semibold text-slate-900 sm:text-xl">{title}</h1>
        {subtitle && <p className="break-words text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
