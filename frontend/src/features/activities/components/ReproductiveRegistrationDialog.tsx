"use client";

import { activityToday, deadlineMaximum, recordDateError } from "../dates";

import { ActivityFields, activityFieldsPayload, emptyActivityFields } from "./ActivityFields";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Baby, Dna, Plus, Stethoscope, TriangleAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import { listCorralsRequest } from "@/features/corrals/api";
import type { Corral } from "@/features/corrals/types";
import {
  createCalvingRequest,
  createPregnancyCheckRequest,
  createPregnancyLossRequest,
  listBreedingsRequest,
  type BreedingRecord,
  type CalfInput,
} from "../records-api";

interface ReproductiveRegistrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void | Promise<void>;
  onOpenInsemination: () => void;
}

type RecordType = "calving" | "check" | "loss";

const lossLabels = {
  ABORTION: "Aborto",
  EMBRYONIC_LOSS: "Pérdida embrionaria",
  STILLBIRTH: "Mortinato",
  OTHER: "Otro",
} as const;

export function ReproductiveRegistrationDialog({ open, onOpenChange, onSuccess, onOpenInsemination }: ReproductiveRegistrationDialogProps) {
  const { token } = useAuth();
  const [activityFields, setActivityFields] = useState({ ...emptyActivityFields });
  const [recordType, setRecordType] = useState<RecordType | null>(null);
  const [breedings, setBreedings] = useState<BreedingRecord[]>([]);
  const [corrals, setCorrals] = useState<Corral[]>([]);
  const [breedingId, setBreedingId] = useState("");
  const [corralId, setCorralId] = useState("");
  const [date, setDate] = useState(() => activityToday());
  const [observation, setObservation] = useState("");
  const [method, setMethod] = useState<"RECTAL" | "ULTRASOUND">("RECTAL");
  const [diagnosis, setDiagnosis] = useState<"PREGNANT" | "NOT_PREGNANT">("PREGNANT");
  const [lossType, setLossType] = useState<keyof typeof lossLabels>("ABORTION");
  const [probableCause, setProbableCause] = useState("");
  const [calves, setCalves] = useState<CalfInput[]>([{ tag: "", gender: "MALE", name: "" }]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !token) return;
    let cancelled = false;
    async function loadOptions() {
      setIsLoading(true);
      setError(null);
      try {
        const [breedingList, corralList] = await Promise.all([
          listBreedingsRequest(token!),
          listCorralsRequest(token!),
        ]);
        if (!cancelled) {
          setBreedings(breedingList);
          setCorrals(corralList.items);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "No se pudieron cargar los servicios reproductivos.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadOptions();
    return () => { cancelled = true; };
  }, [open, token]);

  const selectedBreeding = breedings.find((breeding) => breeding.id === breedingId);
  const dateMinimum = selectedBreeding?.date.slice(0, 10) ?? "1900-01-01";
  const availableBreedings = useMemo(() => {
    if (recordType === "calving" || recordType === "loss") return breedings.filter((breeding) => breeding.pregnancyState === "PREGNANT");
    return breedings.filter((breeding) => breeding.pregnancyState === "SERVICE_RECORDED" || breeding.pregnancyState === "PREGNANT" || breeding.pregnancyState === "NOT_PREGNANT");
  }, [breedings, recordType]);

  function close(nextOpen: boolean) {
    if (!nextOpen) {
      setActivityFields({ ...emptyActivityFields });
      setRecordType(null);
      setBreedingId("");
      setCorralId("");
      setObservation("");
      setProbableCause("");
      setDate(activityToday());
      setCalves([{ tag: "", gender: "MALE", name: "" }]);
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dateError = recordDateError(date, dateMinimum);
    if (dateError) { setError(dateError); return; }
    if (!token || !recordType) return;
    if (!breedingId) {
      setError("Selecciona el servicio reproductivo asociado.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      if (recordType === "calving") {
        const normalizedCalves = calves.map((calf) => ({ ...calf, tag: calf.tag.trim(), name: calf.name?.trim() || undefined }));
        if (normalizedCalves.some((calf) => !calf.tag)) throw new Error("Cada ternero debe tener una identificación.");
        await createCalvingRequest(token, { ...activityFieldsPayload(activityFields),
          breedingId,
          date,
          corralId: corralId || undefined,
          observation: observation || undefined,
          calves: normalizedCalves,
        });
      } else if (recordType === "check") {
        await createPregnancyCheckRequest(token, { ...activityFieldsPayload(activityFields), breedingId, date, method, diagnosis, observation: observation || undefined });
      } else {
        await createPregnancyLossRequest(token, { ...activityFieldsPayload(activityFields), breedingId, date, type: lossType, probableCause: probableCause || undefined, observation: observation || undefined });
      }
      await onSuccess();
      close(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : "No se pudo guardar el registro reproductivo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const title = recordType === "calving" ? "Registro de Partos" : recordType === "check" ? "Detección de Preñez" : "Pérdida de Preñez";
  const Icon = recordType === "calving" ? Baby : recordType === "check" ? Stethoscope : TriangleAlert;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogPopup className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <div className="flex items-center gap-3 pr-8">{recordType && <button type="button" onClick={() => { setRecordType(null); setError(null); }} aria-label="Volver a actividades reproductivas" className="rounded-md p-1 text-muted-foreground hover:bg-muted"><ArrowLeft className="h-4 w-4" /></button>}<span className="rounded-md bg-primary/10 p-2 text-primary"><Icon className="h-5 w-5" /></span><div><DialogTitle>{recordType ? title : "Actividades Reproductivas"}</DialogTitle><DialogDescription>{recordType ? "El registro quedará vinculado al servicio reproductivo y a la actividad." : "Selecciona el tipo de registro reproductivo."}</DialogDescription></div></div>
        {error && <p role="alert" className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {isLoading && <p className="mt-4 text-sm text-muted-foreground">Cargando servicios reproductivos...</p>}
        {!recordType ? <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <RecordCard icon={Dna} title="Inseminación Artificial" description="Registra el servicio y las hembras inseminadas" disabled={false} onClick={onOpenInsemination} />
          <RecordCard icon={Baby} title="Registro de Partos" description="Registra el parto y los terneros nacidos" disabled={!breedings.some((breeding) => breeding.pregnancyState === "PREGNANT")} onClick={() => { setRecordType("calving"); setBreedingId(""); }} />
          <RecordCard icon={Stethoscope} title="Detección de Preñez" description="Registra tacto rectal o ecografía" disabled={!breedings.length} onClick={() => { setRecordType("check"); setBreedingId(""); }} />
          <RecordCard icon={TriangleAlert} title="Pérdida de Preñez" description="Registra aborto o pérdida gestacional" disabled={!breedings.some((breeding) => breeding.pregnancyState === "PREGNANT")} onClick={() => { setRecordType("loss"); setBreedingId(""); }} />
          {breedings.length === 0 && !isLoading && <p className="text-sm text-muted-foreground sm:col-span-2">Registra primero una inseminación para habilitar los controles reproductivos.</p>}
        </div> : <form onSubmit={submit} className="mt-5 space-y-4">
          <ActivityFields value={activityFields} onChange={setActivityFields} />
          <h3 className="text-sm font-semibold">Datos específicos del registro</h3>
          <label className="block text-sm font-medium">Servicio / madre <span className="text-destructive">*</span><select required value={breedingId} onChange={(event) => setBreedingId(event.target.value)} className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"><option value="">Seleccionar animal y servicio</option>{availableBreedings.map((breeding) => <option key={breeding.id} value={breeding.id}>{breeding.Mother.tag}{breeding.Mother.name ? ` · ${breeding.Mother.name}` : ""}{breeding.Father ? ` · Toro ${breeding.Father.tag}` : ""} · ${new Date(breeding.date).toLocaleDateString()}</option>)}</select></label>
          {selectedBreeding && <p className="rounded-md bg-muted/40 p-3 text-sm text-muted-foreground">Madre: {selectedBreeding.Mother.tag}{selectedBreeding.Father ? ` · Padre: ${selectedBreeding.Father.tag}` : ""}</p>}
          <label className="block text-sm font-medium">Fecha <span className="text-destructive">*</span><input required type="date" min={dateMinimum} max={deadlineMaximum()} value={date} onChange={(event) => setDate(event.target.value)} className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal" /></label>
          {recordType === "calving" && <><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Terneros nacidos</h3><Button type="button" variant="outline" size="sm" onClick={() => setCalves((items) => [...items, { tag: "", gender: "MALE", name: "" }])}><Plus className="h-4 w-4" />Agregar ternero</Button></div><div className="space-y-3">{calves.map((calf, index) => <div key={index} className="grid gap-3 rounded-md border p-3 sm:grid-cols-[1fr_1fr_1fr_auto]"><label className="text-xs font-medium">Identificación *<input required value={calf.tag} onChange={(event) => setCalves((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, tag: event.target.value } : item))} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm font-normal" placeholder="Caravana" /></label><label className="text-xs font-medium">Nombre<input value={calf.name ?? ""} onChange={(event) => setCalves((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm font-normal" placeholder="Opcional" /></label><label className="text-xs font-medium">Sexo<select value={calf.gender} onChange={(event) => setCalves((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, gender: event.target.value as CalfInput["gender"] } : item))} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm font-normal"><option value="MALE">Macho</option><option value="FEMALE">Hembra</option></select></label><Button type="button" variant="ghost" size="icon" title="Quitar ternero" disabled={calves.length === 1} onClick={() => setCalves((items) => items.filter((_, itemIndex) => itemIndex !== index))}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>)}</div><label className="block text-sm font-medium">Corral para los terneros (opcional)<select value={corralId} onChange={(event) => setCorralId(event.target.value)} className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"><option value="">Sin asignar por ahora</option>{corrals.map((corral) => <option key={corral.id} value={corral.id}>{corral.name} · {corral.capacidadDisponible} libres</option>)}</select></label></>}
          {recordType === "check" && <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Método<select value={method} onChange={(event) => setMethod(event.target.value as typeof method)} className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"><option value="RECTAL">Tacto rectal</option><option value="ULTRASOUND">Ecografía</option></select></label><label className="text-sm font-medium">Diagnóstico<select value={diagnosis} onChange={(event) => setDiagnosis(event.target.value as typeof diagnosis)} className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"><option value="PREGNANT">Preñada</option><option value="NOT_PREGNANT">Vacía</option></select></label></div>}
          {recordType === "loss" && <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Tipo de pérdida<select value={lossType} onChange={(event) => setLossType(event.target.value as typeof lossType)} className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal">{Object.entries(lossLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="text-sm font-medium">Causa probable<input value={probableCause} onChange={(event) => setProbableCause(event.target.value)} className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal" placeholder="Opcional" /></label></div>}
          <label className="block text-sm font-medium">Observaciones<textarea value={observation} onChange={(event) => setObservation(event.target.value)} className="mt-1.5 min-h-20 w-full rounded-md border bg-background p-3 font-normal" /></label>
          <div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" onClick={() => close(false)}>Cancelar</Button><Button type="submit" disabled={isSubmitting || isLoading || !availableBreedings.length}>{isSubmitting ? "Guardando..." : `Registrar ${title}`}</Button></div>
        </form>}
      </DialogPopup>
    </Dialog>
  );
}

function RecordCard({ icon: Icon, title, description, disabled, onClick }: { icon: typeof Baby; title: string; description: string; disabled: boolean; onClick: () => void }) {
  return <button type="button" disabled={disabled} onClick={onClick} className="flex min-h-24 items-center gap-4 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-50"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span><span><span className="block font-semibold">{title}</span><span className="mt-0.5 block text-sm text-muted-foreground">{description}</span></span></button>;
}
