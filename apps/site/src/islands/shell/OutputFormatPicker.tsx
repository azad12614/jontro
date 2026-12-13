import { useId } from "react";

import { RadioGroup } from "@/islands/shell/RadioGroup";
import { fieldLabel, labelText } from "@/islands/shell/styles";
import { IMAGE_FORMATS, type ImageOutput, outputSummary } from "@/lib/image-output";

/**
 * The output settings of an image tool (M3 step 4a): the format, a quality slider for JPG and WebP,
 * and, for JPG, the colour that goes behind transparent areas (D-037). They sit in one collapsed
 * "Output" group with a one-line summary (D-129), since most visits never change them.
 */
export function OutputFormatPicker({
  value,
  onChange,
  showBackground = true,
  collapsed = true,
}: {
  readonly value: ImageOutput;
  readonly onChange: (value: ImageOutput) => void;
  /** False where the tool has its own background colour (Combine). */
  readonly showBackground?: boolean;
  /** False where the format is the tool's own job (Convert image): the settings stay in view. */
  readonly collapsed?: boolean;
}) {
  const qualityId = useId();
  const backgroundId = useId();
  const settings = (
    <div className="flex flex-col gap-4">
      <RadioGroup
        legend="Format"
        options={IMAGE_FORMATS}
        value={value.format}
        ink="image"
        onChange={(format) => {
          onChange({ ...value, format });
        }}
      />
      {value.format !== "png" && (
        <div>
          <label htmlFor={qualityId} className={fieldLabel}>
            Quality {value.quality}%
          </label>
          <input
            id={qualityId}
            type="range"
            min={10}
            max={100}
            step={5}
            value={value.quality}
            onChange={(event) => {
              onChange({ ...value, quality: Number(event.target.value) });
            }}
            className="mt-2 h-11 w-full accent-image"
          />
        </div>
      )}
      {value.format === "jpg" && showBackground && (
        <div>
          <label htmlFor={backgroundId} className={fieldLabel}>
            Background for transparent areas
          </label>
          <input
            id={backgroundId}
            type="color"
            value={value.background}
            onChange={(event) => {
              onChange({ ...value, background: event.target.value });
            }}
            className="mt-2 block h-11 w-20 cursor-pointer border-2 border-line bg-field"
          />
        </div>
      )}
    </div>
  );
  if (!collapsed) return settings;
  return (
    <details className="group border-t border-line-soft">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 pt-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
        <span className={labelText}>Output</span>
        <span className="font-data text-[0.8125rem] text-muted">{outputSummary(value)}</span>
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="ml-auto group-open:rotate-180"
        >
          <path d="M3 6l5 5 5-5" />
        </svg>
      </summary>
      <div className="pt-3">{settings}</div>
    </details>
  );
}
