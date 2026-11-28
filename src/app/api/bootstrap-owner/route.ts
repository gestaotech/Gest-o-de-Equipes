import { NextResponse } from "next/server";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { issueAccountToken } from "@/server/account-token";
import { consumeAttempt } from "@/lib/db-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OWNER_EMAIL = "gestaotech18@gmail.com";
const OWNER_NAME = "Gestão Tech";
const ORGANIZATION_SLUG = "gestao-tech";

function secretMatches(received: string, expected: string): boolean {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && a.length >= 32 && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Solicitação inválida." }, { status: 403 });
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  try {
    await consumeAttempt(`owner-bootstrap:${ip}`, 5, 15 * 60 * 1000);
  } catch {
    return NextResponse.json(
      { error: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429 }
    );
  }

  const expectedSecret = process.env.OWNER_BOOTSTRAP_SECRET ?? "";
  if (expectedSecret.length < 32) {
    return NextResponse.json({ error: "Ativação inicial indisponível." }, { status: 503 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Solicitação inválida." }, { status: 400 });
  }

  const receivedSecret = form.get("secret");
  if (typeof receivedSecret !== "string" || !secretMatches(receivedSecret, expectedSecret)) {
    return NextResponse.json({ error: "Código de ativação inválido." }, { status: 401 });
  }

  try {
    const rawToken = await prisma.$transaction(
      async (tx) => {
        const organizations = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "organizations"
          WHERE "slug" = ${ORGANIZATION_SLUG}
          FOR UPDATE
        `;
        const organization = organizations[0];
        if (!organization) throw new Error("BOOTSTRAP_ORGANIZATION_NOT_FOUND");

        const existingUser = await tx.user.findUnique({
          where: { email: OWNER_EMAIL },
          select: { id: true },
        });

        if (existingUser) {
          const ownerMembership = await tx.organizationMember.findFirst({
            where: {
              organizationId: organization.id,
              userId: existingUser.id,
              role: "OWNER",
              status: "ATIVO",
            },
            select: { id: true },
          });
          const pendingFirstAccess = await tx.accountToken.findFirst({
            where: {
              userId: existingUser.id,
              type: "FIRST_ACCESS",
              usedAt: null,
            },
            select: { id: true },
          });

          // Permite recuperar o convite perdido, mas nunca reinicia uma conta já ativada.
          if (!ownerMembership || !pendingFirstAccess) {
            throw new Error("BOOTSTRAP_ALREADY_USED");
          }
          return issueAccountToken(existingUser.id, "FIRST_ACCESS", tx);
        }

        const organizationMembers = await tx.organizationMember.count({
          where: { organizationId: organization.id },
        });
        if (organizationMembers > 0) throw new Error("BOOTSTRAP_ALREADY_USED");

        const unusablePassword = randomBytes(48).toString("base64url");
        const user = await tx.user.create({
          data: {
            name: OWNER_NAME,
            email: OWNER_EMAIL,
            passwordHash: await hashPassword(unusablePassword),
          },
        });

        await tx.organizationMember.create({
          data: {
            organizationId: organization.id,
            userId: user.id,
            role: "OWNER",
            status: "ATIVO",
          },
        });

        return issueAccountToken(user.id, "FIRST_ACCESS", tx);
      },
      { isolationLevel: "Serializable", maxWait: 10_000, timeout: 20_000 }
    );

    const activationUrl = new URL("/primeiro-acesso", request.url);
    activationUrl.searchParams.set("t", rawToken);
    return NextResponse.redirect(activationUrl, 303);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "BOOTSTRAP_ALREADY_USED") {
      return NextResponse.json(
        { error: "A conta já foi ativada ou o provisionamento inicial já foi utilizado." },
        { status: 409 }
      );
    }
    if (message === "BOOTSTRAP_ORGANIZATION_NOT_FOUND") {
      return NextResponse.json({ error: "Organização principal não encontrada." }, { status: 404 });
    }
    if (error && typeof error === "object" && "code" in error && error.code === "P2034") {
      return NextResponse.json(
        { error: "Conflito ao ativar a conta. Atualize a página e tente novamente." },
        { status: 409 }
      );
    }
    console.error("[owner-bootstrap] Falha ao provisionar a conta inicial.");
    return NextResponse.json({ error: "Não foi possível concluir a ativação." }, { status: 500 });
  }
}
