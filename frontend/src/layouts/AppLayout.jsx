import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu, Scale } from 'lucide-react';
import Sidebar from './Sidebar.jsx';

export default function AppLayout() {
  const [menuAberto, setMenuAberto] = useState(false);
  const { pathname } = useLocation();

  // no celular o menu é uma gaveta: fecha ao navegar
  useEffect(() => {
    setMenuAberto(false);
  }, [pathname]);

  // trava a rolagem da página enquanto a gaveta está aberta
  useEffect(() => {
    document.body.style.overflow = menuAberto ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuAberto]);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar aberto={menuAberto} onFechar={() => setMenuAberto(false)} />
      <div className="min-w-0 flex-1">
        {/* barra superior, só em telas pequenas */}
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            aria-label="Abrir menu"
            onClick={() => setMenuAberto(true)}
            className="-ml-1 rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <Menu className="h-6 w-6" />
          </button>
          <Scale className="h-5 w-5 text-brand-600" />
          <span className="text-base font-semibold text-slate-900">Jurimetria IA</span>
        </div>
        <Outlet />
      </div>
    </div>
  );
}
