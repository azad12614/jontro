import type { Placed } from "@jontro/engine/combine/layout";
import { useEffect, useState } from "react";

import type { TrayFile } from "@/islands/shell/InputTray";
import { fieldLabel } from "@/islands/shell/styles";

interface Image extends TrayFile {
  readonly width: number;
  readonly height: number;
}

/** One image of the preview, where the layout puts it, as shares of the whole. */
function PlacedImage({
  image,
  x,
  y,
  layout,
}: {
  readonly image: Image;
  readonly x: number;
  readonly y: number;
  readonly layout: Placed;
}) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const made = URL.createObjectURL(image.file);
    setUrl(made);
    return () => {
      URL.revokeObjectURL(made);
    };
  }, [image.file]);
  const share = (part: number, whole: number): string => `${String((part * 100) / whole)}%`;
  return (
    <img
      src={url}
      alt=""
      className="absolute"
      style={{
        left: share(x, layout.width),
        top: share(y, layout.height),
        width: share(image.width, layout.width),
        height: share(image.height, layout.height),
      }}
    />
  );
}

/** The combined image before the run: the engine's own layout, drawn by the browser. */
export function CombinePreview({
  images,
  layout,
  background,
}: {
  readonly images: readonly Image[];
  readonly layout: Placed;
  readonly background: string;
}) {
  return (
    <section aria-label="Preview" className="flex flex-col gap-2">
      <span className={fieldLabel}>Preview</span>
      <div
        className="relative w-full self-center overflow-hidden border-2 border-line"
        style={{
          background,
          maxWidth: `min(100%, ${String((60 * layout.width) / layout.height)}vh)`,
          aspectRatio: `${String(layout.width)} / ${String(layout.height)}`,
        }}
      >
        {images.map((image, index) => {
          const place = layout.places[index];
          return (
            place && (
              <PlacedImage key={image.id} image={image} x={place.x} y={place.y} layout={layout} />
            )
          );
        })}
      </div>
    </section>
  );
}
