import { dataUrl, toBase64 } from "@jontro/engine/base64/base64";
import { detectFileType } from "@jontro/engine/file-type";
import { readBytes } from "@jontro/engine/read-bytes";
import { useId, useRef, useState } from "react";

import { CopyButton } from "@/islands/shell/CopyButton";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { fieldLabel } from "@/islands/shell/styles";
import { formatFileSize } from "@/lib/file-size";
import { INPUT_LIMITS } from "@/lib/limits";

/** Longer text is not put in a text box: the browser slows down. Copy still works (D-112). */
const MAX_SHOWN = 2_000_000;

type Result =
  | { readonly ok: true; readonly bytes: number; readonly base64: string; readonly url: string }
  | { readonly ok: false; readonly message: string };

/** The file as Base64 and as a data URL, or why not. */
async function encode(file: File): Promise<Result> {
  const bytes = await readBytes(file);
  if (bytes === undefined) {
    return {
      ok: false,
      message: `${file.name} cannot be read. It may have been moved or deleted.`,
    };
  }
  const type = detectFileType(bytes);
  if (!type.ok || type.type === "pdf") {
    return { ok: false, message: `${file.name} is not a JPG, PNG, WebP, BMP or GIF image.` };
  }
  const base64 = toBase64(bytes);
  return { ok: true, bytes: bytes.length, base64, url: dataUrl(type.type, base64) };
}

function Output({ label, text, what }: { label: string; text: string; what: string }) {
  const id = useId();
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label htmlFor={id} className={fieldLabel}>
          {label} ({formatFileSize(text.length)})
        </label>
        <CopyButton label={`Copy ${label.toLowerCase()}`} text={text} what={what} />
      </div>
      {text.length <= MAX_SHOWN ? (
        <textarea
          id={id}
          readOnly
          rows={6}
          value={text}
          className="mt-2 w-full border-2 border-field bg-sunk p-3 font-data text-sm break-all text-ink"
        />
      ) : (
        <p id={id} className="mt-2 border-2 border-line bg-sunk p-3 text-muted">
          Too long to show here. Copy it with the button.
        </p>
      )}
    </div>
  );
}

/**
 * Image to Base64 (PRD tool 26, M3 step 9, D-112): the data URL and the raw Base64 of one image, each
 * with a Copy button, and their sizes. Our own encoder runs on the page as the file is added.
 */
export function Base64Tool() {
  const [file, setFile] = useState<TrayFile>();
  const [result, setResult] = useState<Result>();
  /** The file shown now: a result for an earlier one is dropped. */
  const latest = useRef<number | undefined>(undefined);

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setResult(undefined);
    latest.current = next?.id;
    if (next === undefined) return;
    void encode(next.file).then((found) => {
      if (latest.current === next.id) setResult(found);
    });
  };

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <InputTray
        files={file === undefined ? [] : [file]}
        addLabel="Add an image"
        accept="image/jpeg,image/png,image/webp,image/bmp,image/gif"
        limits={INPUT_LIMITS.image}
        multiple={false}
        onAdd={(added) => {
          choose(toTrayFiles(added.slice(0, 1))[0]);
        }}
        onRemove={() => {
          choose(undefined);
        }}
      />
      {result?.ok === false && (
        <p role="alert" className="font-semibold text-error">
          {result.message}
        </p>
      )}
      {result?.ok === true && (
        <>
          <p role="status" className="border-2 border-line bg-sunk p-4 text-ink">
            Image {formatFileSize(result.bytes)}. As Base64 it is{" "}
            {formatFileSize(result.base64.length)}, about a third bigger.
          </p>
          <Output label="Data URL" text={result.url} what="the data URL" />
          <Output label="Base64" text={result.base64} what="the Base64" />
        </>
      )}
    </div>
  );
}
