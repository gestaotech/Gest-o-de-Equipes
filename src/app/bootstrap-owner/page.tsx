import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ativação inicial",
  robots: { index: false, follow: false },
};

export default function OwnerBootstrapPage() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight">Ativação inicial</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Área temporária para provisionar a conta proprietária da Gestão Tech.
          Informe o código de ativação fornecido pelo responsável pelo sistema.
        </p>
        <form action="/api/bootstrap-owner" method="post" className="mt-6 space-y-4">
          <label htmlFor="secret" className="block text-sm font-medium">
            Código de ativação
          </label>
          <input
            id="secret"
            name="secret"
            type="password"
            required
            minLength={32}
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            type="submit"
            className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Criar conta e gerar link de primeiro acesso
          </button>
        </form>
        <p className="mt-4 text-xs text-muted-foreground">
          O código é validado no servidor. A conta só pode ser criada uma vez,
          e a senha será definida pelo titular em um link de uso único.
        </p>
      </div>
    </main>
  );
}
