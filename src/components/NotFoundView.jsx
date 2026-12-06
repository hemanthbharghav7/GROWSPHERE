import { ArrowLeft, Compass, SignIn } from '@phosphor-icons/react';

export default function NotFoundView({ onGoHome, onOpenWorkspace }) {
  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6] px-4 py-16 text-center"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <Compass size={24} weight="duotone" />
        </div>
        <p className="caption-3 mt-4 text-emerald-700">Page not found</p>
        <h1 className="heading-4 mt-2 text-slate-900">This page does not exist</h1>
        <p className="body-6 mt-3 text-slate-600">
          The link you opened is outside GrowSphere. Return to the overview page or sign in to
          your business workspace.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="button-sm inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-800 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 active:scale-[0.98]"
          >
            <ArrowLeft size={16} weight="bold" />
            Back to home
          </button>
          <button
            type="button"
            onClick={onOpenWorkspace}
            className="button-sm inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-3 py-2 text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 active:scale-[0.98]"
          >
            <SignIn size={16} weight="bold" />
            Sign in to workspace
          </button>
        </div>
      </div>
    </main>
  );
}
