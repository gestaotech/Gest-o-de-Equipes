"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { completeFirstAccess } from "@/server/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/types";

export function FirstAccessForm() {
  const router = useRouter();
  const params = useSearchParams();
  // Aceita ambos os nomes para manter compatibilidade com convites já emitidos.
  const token = params.get("t") ?? params.get("token") ?? "";

  const [state, formAction, pending] = useActionState(
    async (_prev: ActionResult, formData: FormData) => {
      const res = (await completeFirstAccess({
        token: String(formData.get("token") ?? token),
        password: String(formData.get("password") ?? ""),
        confirm: String(formData.get("confirm") ?? ""),
      })) as ActionResult;
      if (res.success) {
        toast("Senha criada! Faça login para acessar.");
        setTimeout(() => router.push("/login"), 400);
      } else {
        toast(res.error?.message ?? "Erro ao definir a senha.", "error");
      }
      return res;
    },
    { success: false }
  );

  if (!token) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">
            Link inválido. Solicite um novo convite ao administrador.
          </p>
          <Link href="/login" className="mt-3 inline-block text-sm font-medium text-blue-600 hover:underline">
            Voltar ao login
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Primeiro acesso</CardTitle>
        <p className="text-sm text-muted-foreground">
          Crie sua senha com ao menos 8 caracteres, incluindo letra e número. O convite é de uso único e válido por 24 horas.
        </p>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="token" value={token} />
          <div>
            <Label htmlFor="password">Nova senha</Label>
            <Input id="password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
          </div>
          <div>
            <Label htmlFor="confirm">Confirme a senha</Label>
            <Input id="confirm" name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
          </div>
          {state.error && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {state.error.message}
            </div>
          )}
          <Button type="submit" className="w-full" loading={pending}>
            Criar senha
          </Button>
        </form>
        <div className="mt-4 text-center text-sm text-muted-foreground">
          Já tem senha?{" "}
          <Link href="/login" className="font-medium text-blue-600 hover:underline">
            Entrar
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
