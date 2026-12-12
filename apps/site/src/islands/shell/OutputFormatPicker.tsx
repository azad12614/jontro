import { useId } from "react";

import { RadioGroup } from "@/islands/shell/RadioGroup";
import { fieldLabel } from "@/islands/shell/styles";
import { IMAGE_FORMATS, type ImageOutput } from "@/lib/image-output";

/**
 * The output settings of an image tool (M3 step 4a): the format, a quality slider for JPG and WebP,
 * and, for JPG, the colour that goes behind transparent areas (D-037).
 */
export function OutputFormatPicker({
  value,
  onChange,
  showBackground = true,
}: {
  readonly value: ImageOutput;
  readonly onChange: (value: ImageOutput) => void;
  /** False where the tool has its own background colour (Combine). */
  readonly showBackground?: boolean;
}) {
  const qualityId = useId();
  const backgroundId = useId();
  return (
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
            className="mt-2 w-full accent-image"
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
}
