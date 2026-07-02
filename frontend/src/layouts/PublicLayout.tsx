import { Link, Outlet } from "react-router-dom";
import { Sparkles } from "lucide-react";

export default function PublicLayout() {
  return (
    <div className="light-page min-h-screen bg-[#fafafa] text-gray-900">
      <header className="border-b border-orange-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link to="/generate" className="flex items-center gap-2 font-semibold text-gray-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500 text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <span>
              Антиплагиат · Генерация ВКР
              <span className="block text-xs font-normal text-gray-500">на проверенных источниках</span>
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <Link to="/generate/works" className="text-sm text-gray-500 hover:text-orange-600">
              Мои работы
            </Link>
            <Link to="/generate/works-all" className="text-sm text-gray-500 hover:text-orange-600">
              Все работы
            </Link>
            <Link to="/" className="text-sm text-gray-500 hover:text-orange-600">
              Рерайт документов
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-gray-100 py-6 text-center text-xs text-gray-400">
        Только verified-источники · без выдуманных фактов · экспорт Word / PDF
      </footer>
    </div>
  );
}
