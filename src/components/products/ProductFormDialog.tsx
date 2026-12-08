import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/useMe";
import { businessUnitsQueryOptions, type ProductWithUnit } from "@/lib/products";
import { CATEGORY_LABELS, CLASSIFICATIONS, HEALTH_LABELS, PRIORITY_LABELS, STAGE_LABELS } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "@/components/common/fields";

const keys = <T extends Record<string, string>>(map: T) => Object.keys(map) as [keyof T & string, ...(keyof T & string)[]];

const schema = z.object({
  name: z.string().trim().min(1, "Informe o nome do produto").max(160, "Máximo de 160 caracteres"),
  short_name: z.string().trim().max(40, "Máximo de 40 caracteres"),
  summary: z.string().trim().max(2000, "Máximo de 2000 caracteres"),
  category: z.enum(keys(CATEGORY_LABELS)),
  business_unit_id: z.string(),
  lifecycle_stage: z.enum(keys(STAGE_LABELS)),
  health: z.enum(keys(HEALTH_LABELS)),
  priority: z.enum(keys(PRIORITY_LABELS)),
  launch_date: z.string(),
  classification: z.enum(["0", "1", "2", "3", "4"]),
});
type FormValues = z.infer<typeof schema>;

export interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When given, the dialog edits this product; otherwise it creates one. */
  product?: ProductWithUnit;
}

function defaults(product: ProductWithUnit | undefined, clearance: number): FormValues {
  const parsed = schema.safeParse({
    name: product?.name ?? "",
    short_name: product?.short_name ?? "",
    summary: product?.summary ?? "",
    category: product?.category ?? "produto_digital",
    business_unit_id: product?.business_unit_id ?? "",
    lifecycle_stage: product?.lifecycle_stage ?? "estruturacao",
    health: product?.health ?? "saudavel",
    priority: product?.priority ?? "media",
    launch_date: product?.launch_date ?? "",
    classification: String(product?.classification ?? Math.min(1, clearance)),
  });
  if (parsed.success) return parsed.data;
  return { name: product?.name ?? "", short_name: "", summary: "", category: "produto_digital", business_unit_id: "", lifecycle_stage: "estruturacao", health: "saudavel", priority: "media", launch_date: "", classification: "0" };
}

export function ProductFormDialog({ open, onOpenChange, product }: ProductFormDialogProps) {
  const me = useMe();
  const queryClient = useQueryClient();
  const units = useQuery(businessUnitsQueryOptions);
  const form = useForm<FormValues>({ resolver: zodResolver(schema), values: defaults(product, me.clearance) });
  const { register, handleSubmit, formState } = form;

  const save = useMutation({
    mutationFn: async (values: FormValues) => {
      const payload = {
        name: values.name,
        short_name: values.short_name || null,
        summary: values.summary,
        category: values.category,
        business_unit_id: values.business_unit_id || null,
        lifecycle_stage: values.lifecycle_stage,
        health: values.health,
        priority: values.priority,
        launch_date: values.launch_date || null,
        classification: Number(values.classification),
      };
      // No "returning" on insert: the creator's membership is added by the database right after the row exists.
      const { error } = product
        ? await supabase.from("products").update(payload).eq("id", product.id)
        : await supabase.from("products").insert({ ...payload, created_by: me.userId, owner_id: me.userId, owner_display: me.nome });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success(product ? "Produto atualizado" : "Produto criado");
      onOpenChange(false);
    },
    onError: () => toast.error("Não foi possível salvar", { description: "Verifique se você tem permissão e nível de acesso para esta classificação." }),
  });

  const e = formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{product ? "Editar produto" : "Novo produto"}</DialogTitle>
          <DialogDescription>A classificação define quem pode ver este produto.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit((values) => save.mutate(values))} className="grid grid-cols-1 gap-4 md:grid-cols-2" noValidate>
          <Field label="Nome do produto" htmlFor="p-name" error={e.name?.message}>
            <Input id="p-name" {...register("name")} />
          </Field>
          <Field label="Nome curto" htmlFor="p-short" error={e.short_name?.message}>
            <Input id="p-short" {...register("short_name")} />
          </Field>
          <Field label="Resumo" htmlFor="p-summary" error={e.summary?.message} className="md:col-span-2">
            <Textarea id="p-summary" rows={3} {...register("summary")} />
          </Field>
          <Field label="Categoria" htmlFor="p-category">
            <NativeSelect id="p-category" {...register("category")}>
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Unidade de negócio" htmlFor="p-unit">
            <NativeSelect id="p-unit" {...register("business_unit_id")}>
              <option value="">Não definida</option>
              {(units.data ?? []).map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Estágio do ciclo de vida" htmlFor="p-stage">
            <NativeSelect id="p-stage" {...register("lifecycle_stage")}>
              {Object.entries(STAGE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Saúde" htmlFor="p-health">
            <NativeSelect id="p-health" {...register("health")}>
              {Object.entries(HEALTH_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Prioridade estratégica" htmlFor="p-priority">
            <NativeSelect id="p-priority" {...register("priority")}>
              {Object.entries(PRIORITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Data de lançamento" htmlFor="p-date">
            <Input id="p-date" type="date" {...register("launch_date")} />
          </Field>
          <Field label="Classificação da informação" htmlFor="p-class" className="md:col-span-2">
            <NativeSelect id="p-class" {...register("classification")}>
              {CLASSIFICATIONS.filter((c) => c.level <= me.clearance).map((c) => (
                <option key={c.level} value={String(c.level)}>{c.code} · {c.label}</option>
              ))}
            </NativeSelect>
          </Field>
          <DialogFooter className="md:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Salvando..." : "Salvar"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
