// The upload form under a job with a confirmed visit: the old `uploadForm(job)`. Up to 5 files at a time, PDF, JPG,
// PNG or HEIC, 20 MB each, with an optional total price and note. Files can be chosen, or dropped onto the file box
// (as the old native file box allowed); both go through the same checks and messages. Each file goes up on its own (PUT
// /api/vendor/estimates), then one notice (POST /api/vendor/estimates/notify) tells Hansen about the whole upload.

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { FileTrigger, Form, isFileDropItem, type DropItem } from "react-aria-components";
import { Button } from "../components/Button";
import { InputField, TextAreaField } from "../components/fields";
import { Button as ChooseButton } from "../components/kit/Button";
import { DropZone } from "../components/kit/DropZone";
import { StatusMessage, type StatusKind } from "../components/StatusMessage";
import { track } from "../lib/analytics";
import { mb, subClass, type VendorJob } from "./JobCard";

const MAX_FILES = 5;
const MAX_BYTES = 20 * 1024 * 1024;
const OK_EXT = /\.(pdf|jpe?g|png|heic|heif)$/i;
const ACCEPT = [
  ".pdf", ".jpg", ".jpeg", ".png", ".heic", ".heif",
  "application/pdf", "image/jpeg", "image/png", "image/heic", "image/heif",
];

function problem(files: File[]) {
  if (!files.length) return "Choose at least one file.";
  if (files.length > MAX_FILES) return `Choose up to ${MAX_FILES} files at a time.`;
  const big = files.find((f) => f.size > MAX_BYTES);
  if (big) return `${big.name} is ${mb(big.size)}. Each file can be up to 20 MB.`;
  const odd = files.find((f) => !OK_EXT.test(f.name));
  if (odd) return `${odd.name} isn't a PDF, JPG, PNG or HEIC file.`;
  return "";
}

// What Chrome's own file box said next to its button.
const chosenText = (files: File[]) =>
  !files.length ? "No file chosen" : files.length === 1 ? files[0].name : `${files.length} files`;

export function UploadForm({
  job,
  n,
  reload,
  uploaded,
}: {
  job: VendorJob;
  n: number;
  reload: () => Promise<void>;
  uploaded: (count: number) => Promise<void>;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [fileErr, setFileErr] = useState("");
  const [total, setTotal] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [statusKind, setStatusKind] = useState<StatusKind>("working");
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const errId = `a-file-err-${n}`;
  const labelId = useId();
  const hasFiles = job.files.length > 0;

  // React Aria's Button doesn't pass aria-invalid through, so it is set here, as the old page set it on its file box.
  useEffect(() => {
    if (fileErr) chooseRef.current?.setAttribute("aria-invalid", "true");
    else chooseRef.current?.removeAttribute("aria-invalid");
  }, [fileErr]);

  const choose = (list: FileList | File[] | null) => {
    const picked = [...(list ?? [])];
    setFiles(picked);
    setFileErr(problem(picked));
  };

  // A drop (or a paste into React Aria's hidden drop button) replaces the chosen files, as a drop on the old native
  // file box did. Only files count; dropped text or folders are ignored, as before. The accepted types, the limits and
  // the messages are the ones for choosing files (problem() above).
  const drop = async (event: { items: DropItem[] }) => {
    const picked = await Promise.all(event.items.filter(isFileDropItem).map((item) => item.getFile()));
    if (picked.length) choose(picked);
  };

  const notify = (ids: number[]) =>
    fetch("/api/vendor/estimates/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, total, note }),
    });

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const chosen = files;
    const msg = problem(chosen);
    setFileErr(msg);
    if (msg) {
      chooseRef.current?.focus();
      return;
    }
    setBusy(true);
    setStatusKind("working");
    const ids: number[] = [];
    try {
      for (const [i, file] of chosen.entries()) {
        setStatus(`Uploading ${i + 1} of ${chosen.length}: ${file.name}…`);
        const res = await fetch(`/api/vendor/estimates?job=${encodeURIComponent(job.slug)}&name=${encodeURIComponent(file.name)}`, {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        const out = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: number; error?: string };
        if (res.status === 401) {
          void reload();
          return;
        }
        if (!res.ok || !out.ok) throw new Error(`${file.name}: ${out.error || "the upload didn't finish."}`);
        ids.push(out.id as number);
      }
      setStatus("Letting us know…");
      const done = await notify(ids);
      if (!done.ok) throw new Error("Your files are saved, but we couldn't send the notice. Try uploading again.");
      track("estimate_uploaded", { job: job.slug, files: ids.length });
      await uploaded(ids.length);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setStatusKind("error");
      setStatus(ids.length ? `${message} ${ids.length} of ${chosen.length} files went through.` : message);
      if (ids.length) void notify(ids);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Form
      ref={formRef}
      className="a-upload grid gap-3.5 border-t border-solid border-line pt-3.5"
      validationBehavior="aria"
      onSubmit={onSubmit}
    >
      <h3 className={subClass}>{hasFiles ? "Add files" : "Upload your estimate"}</h3>
      <div className="field grid min-w-0 content-start gap-1.5">
        <label id={labelId} htmlFor={`a-file-${n}`} className="text-sm font-semibold">
          Estimate files (PDF, JPG, PNG or HEIC; up to 5 files, 20 MB each)
        </label>
        {/* React Aria adds a hidden button here (one more Tab stop), where a keyboard or screen reader user can
            paste files; its name reads "Estimate files (…) Drop files here". */}
        <DropZone
          aria-labelledby={labelId}
          aria-label="Drop files here"
          onDrop={drop}
          className={`a-drop flex-wrap justify-start gap-3 p-4 text-left ${fileErr ? "border-over" : ""}`}
        >
          <FileTrigger acceptedFileTypes={ACCEPT} allowsMultiple onSelect={choose}>
            <ChooseButton
              ref={chooseRef}
              id={`a-file-${n}`}
              variant="quiet"
              aria-labelledby={labelId}
              aria-describedby={errId}
            >
              Choose Files
            </ChooseButton>
          </FileTrigger>
          <span className="min-w-0 truncate">{chosenText(files)}</span>
        </DropZone>
        <StatusMessage kind="error" id={errId} compact>
          {fileErr}
        </StatusMessage>
      </div>
      <div className="a-row grid grid-cols-1 gap-3.5 sm:grid-cols-[minmax(0,0.6fr)_minmax(0,1fr)]">
        <InputField
          id={`a-total-${n}`}
          label="Total price (optional)"
          maxLength={40}
          autoComplete="off"
          value={total}
          onChange={setTotal}
          inputProps={{ inputMode: "decimal", placeholder: "$1,250" }}
        />
        <TextAreaField
          id={`a-note-${n}`}
          label="Notes (optional)"
          maxLength={1000}
          value={note}
          onChange={setNote}
          textAreaProps={{ rows: 3 }}
        />
      </div>
      <Button variant="lamp" type="submit" className="justify-self-start" isDisabled={busy}>
        {hasFiles ? "Upload more files" : "Upload estimate"}
      </Button>
      <StatusMessage kind={statusKind}>{status}</StatusMessage>
    </Form>
  );
}
