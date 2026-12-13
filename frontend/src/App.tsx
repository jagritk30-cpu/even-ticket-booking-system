export function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Event Ticket Booking System
          </h1>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            Foundation Ready
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-medium text-slate-900">Workspace Initialized</h2>
          <p className="mt-2 text-sm text-slate-600">
            React, TypeScript, Vite, Tailwind CSS, and Vitest are configured for TDD feature
            implementation.
          </p>
        </section>
      </main>
    </div>
  );
}

export default App;
