import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, FileUp, Loader2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUser } from "@/hooks/use-user";
import { qk, type Match } from "@/lib/data";
import { errorMessage, fmtDateTime } from "@/lib/format";
import {
  CSV_TEMPLATE,
  duplicateKey,
  FIELD_LABELS,
  JSON_TEMPLATE,
  markDuplicates,
  parseCsvImport,
  parseJsonImport,
  validateImportFile,
  type ImportRow,
  type ParsedImport,
} from "@/lib/import-matches";
import { importMatches } from "@/lib/matches.functions";
import { RESULT_LABELS, type MatchResult } from "@/lib/valorant";

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

type Loaded = { fileName: string; fileType: "csv" | "json"; parsed: ParsedImport; rows: ImportRow[] };

export function ImportDialog({ open, onOpenChange, existing }: { open: boolean; onOpenChange: (open: boolean) => void; existing: Match[] }) {
  const user = useUser();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const importFn = useServerFn(importMatches);
  const existingKeys = useMemo(() => new Set(existing.map(duplicateKey)), [existing]);

  function reset() {
    setLoaded(null);
    setFileError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function onFile(file: File | undefined) {
    setLoaded(null);
    setFileError(null);
    if (!file) return;
    const check = validateImportFile(file);
    if ("error" in check) {
      setFileError(check.error);
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setFileError("Não foi possível ler o arquivo.");
      return;
    }
    const parsed = check.type === "csv" ? parseCsvImport(text) : parseJsonImport(text);
    if (parsed.fileError) {
      setFileError(parsed.fileError);
      return;
    }
    setLoaded({ fileName: file.name, fileType: check.type, parsed, rows: markDuplicates(parsed.rows, existingKeys) });
  }

  const valid = loaded ? loaded.rows.filter((r) => r.value && r.errors.length === 0 && r.duplicate === "none") : [];
  const invalid = loaded ? loaded.rows.filter((r) => r.errors.length > 0) : [];
  const duplicates = loaded ? loaded.rows.filter((r) => r.errors.length === 0 && r.duplicate !== "none") : [];

  const save = useMutation({
    mutationFn: async () => {
      if (!loaded) throw new Error("Escolha um arquivo.");
      const rows = valid.flatMap((r) => (r.value ? [r.value] : []));
      return importFn({ data: { fileName: loaded.fileName, fileType: loaded.fileType, totalRows: loaded.rows.length, rows } });
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: qk.matches(user.id) });
      toast.success(
        result.imported === 0
          ? "Nenhuma partida nova: todas já estavam salvas."
          : `${result.imported} ${result.imported === 1 ? "partida importada" : "partidas importadas"}${result.skipped > 0 ? `, ${result.skipped} já existiam` : ""}.`,
      );
      reset();
      onOpenChange(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (save.isPending) return;
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Importar partidas</DialogTitle>
          <DialogDescription>Envie um arquivo CSV ou JSON (até 2 MB e 500 partidas). Nada é salvo antes de você revisar e confirmar.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => download("modelo-partidas.csv", CSV_TEMPLATE, "text/csv;charset=utf-8")}>
            <Download />
            Modelo CSV
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => download("modelo-partidas.json", JSON_TEMPLATE, "application/json")}>
            <Download />
            Modelo JSON
          </Button>
        </div>

        <div>
          <label htmlFor="import-file" className="mb-1.5 block text-sm font-medium text-foreground">
            Arquivo
          </label>
          <input
            id="import-file"
            ref={inputRef}
            type="file"
            accept=".csv,.json,text/csv,application/json"
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border file:border-border file:bg-secondary file:px-3 file:py-2 file:text-sm file:text-foreground"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          {fileError && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {fileError}
            </p>
          )}
        </div>

        {loaded && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-md border border-success/40 bg-success/10 p-2">
                <div className="stat-number text-lg text-success">{valid.length}</div>
                prontas para importar
              </div>
              <div className="rounded-md border border-warning/40 bg-warning/10 p-2">
                <div className="stat-number text-lg text-warning">{duplicates.length}</div>
                duplicadas (ignoradas)
              </div>
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2">
                <div className="stat-number text-lg text-destructive">{invalid.length}</div>
                com erro (ignoradas)
              </div>
            </div>
            {loaded.parsed.unknownColumns.length > 0 && (
              <p className="text-xs text-muted-foreground">Colunas não reconhecidas e ignoradas: {loaded.parsed.unknownColumns.join(", ")}</p>
            )}
            <div className="max-h-72 overflow-auto rounded-md border border-border">
              <table className="w-full min-w-[36rem] text-left text-xs">
                <thead className="sticky top-0 bg-card text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Linha</th>
                    <th className="px-3 py-2 font-medium">Data</th>
                    <th className="px-3 py-2 font-medium">Mapa</th>
                    <th className="px-3 py-2 font-medium">Agente</th>
                    <th className="px-3 py-2 font-medium">Resultado</th>
                    <th className="px-3 py-2 font-medium">K/D/A</th>
                    <th className="px-3 py-2 font-medium">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loaded.rows.map((r) => (
                    <tr key={r.line}>
                      <td className="px-3 py-2 text-muted-foreground">{r.line}</td>
                      <td className="px-3 py-2">{r.value ? fmtDateTime(r.value.played_at) : (r.raw.played_at ?? "—")}</td>
                      <td className="px-3 py-2">{r.value?.map ?? r.raw.map ?? "—"}</td>
                      <td className="px-3 py-2">{r.value?.agent ?? r.raw.agent ?? "—"}</td>
                      <td className="px-3 py-2">{r.value ? RESULT_LABELS[r.value.result as MatchResult] : (r.raw.result ?? "—")}</td>
                      <td className="px-3 py-2">{r.value ? `${r.value.kills}/${r.value.deaths}/${r.value.assists}` : `${r.raw.kills ?? "?"}/${r.raw.deaths ?? "?"}/${r.raw.assists ?? "?"}`}</td>
                      <td className="px-3 py-2">
                        {r.errors.length > 0 ? (
                          <span className="text-destructive">{r.errors.map((e) => `${e.field === "arquivo" ? "arquivo" : FIELD_LABELS[e.field]}: ${e.message}`).join("; ")}</span>
                        ) : r.duplicate === "existing" ? (
                          <span className="text-warning">Já está salva</span>
                        ) : r.duplicate === "file" ? (
                          <span className="text-warning">Repetida no arquivo</span>
                        ) : (
                          <span className="text-success">Pronta</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={save.isPending} onClick={() => { reset(); onOpenChange(false); }}>
            Cancelar
          </Button>
          <Button type="button" disabled={!loaded || valid.length === 0 || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? <Loader2 className="animate-spin" /> : <FileUp />}
            {valid.length > 0 ? `Importar ${valid.length} ${valid.length === 1 ? "partida" : "partidas"}` : "Importar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
