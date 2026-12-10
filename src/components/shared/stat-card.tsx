import { type LucideIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import {
  COLUNA_DO_NUMERO,
  TAMANHO_DO_NUMERO_DO_STATCARD,
  estiloDoNumero,
  fonteDoNumero,
  valorSemQuebra,
} from "@/components/shared/numero-do-cartao";

type Trend = { value: string; direction: "up" | "down" | "neutral" };

/**
 * Card de resumo (KPI). Usado nos dashboards. Reutilizável em todos os módulos.
 */
export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  trend,
  className,
}: {
  label: string;
  value: string;
  icon?: LucideIcon;
  hint?: string;
  trend?: Trend;
  className?: string;
}) {
  return (
    // `@container`: a decisão de mostrar o ícone é do CARD, não da viewport. Numa grade de
    // 4 colunas o card pode ficar com ~115px mesmo num monitor grande — media query não
    // enxerga isso.
    <Card className={cn("@container overflow-hidden", className)}>
      <CardContent className="flex items-start justify-between gap-3 p-[15px] sm:gap-4 sm:p-[19px]">
        {/* `min-w-0` é obrigatório: item de flex não encolhe abaixo do conteúdo
            (`min-width: auto`). Sem ele o rótulo empurrava o ícone para fora e o
            `overflow-hidden` do Card o cortava pela metade. */}
        <div className={cn("min-w-0 flex-1 space-y-1.5", COLUNA_DO_NUMERO)}>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          {/* O número se mede por ESTA coluna (`COLUNA_DO_NUMERO`); um contêiner de inline-size
              não tem largura própria, por isso `flex-1`. */}
          <p
            data-numero-do-cartao
            className={cn(
              TAMANHO_DO_NUMERO_DO_STATCARD,
              fonteDoNumero(value),
              "font-semibold tracking-tight tabular-nums",
              valorSemQuebra(value) && "whitespace-nowrap",
            )}
            style={estiloDoNumero(value) as React.CSSProperties | undefined}
          >
            {value}
          </p>
          {(hint || trend) && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {trend && (
                <span
                  className={cn(
                    "font-medium",
                    trend.direction === "up" && "text-success-ink",
                    trend.direction === "down" && "text-destructive",
                    trend.direction === "neutral" && "text-muted-foreground",
                  )}
                >
                  {trend.value}
                </span>
              )}
              {hint}
            </p>
          )}
        </div>
        {/* Abaixo de 13rem de CARD o ícone sai de cena: sobra espaço para o rótulo respirar
            em vez de o texto ser espremido a ponto de quebrar no meio da palavra. O ícone é
            decorativo — o rótulo ao lado já diz o que o número é —, então some sem perda. */}
        {Icon && (
          <div className="hidden size-10 shrink-0 place-items-center rounded-[12px] bg-primary/10 text-primary @[13rem]:grid">
            <Icon className="size-5" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
