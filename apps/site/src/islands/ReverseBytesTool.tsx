import { useState } from "react";

import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";

/** The M1 dummy tool (PLAN.md, M1 "done when"). It exists only in the test build (D-048). */
export function ReverseBytesTool() {
  const [files, setFiles] = useState<readonly TrayFile[]>([]);

  return (
    <InputTray
      files={files}
      addLabel="Add files"
      onAdd={(added) => {
        setFiles((current) => [...current, ...toTrayFiles(added)]);
      }}
      onRemove={(id) => {
        setFiles((current) => current.filter((file) => file.id !== id));
      }}
    />
  );
}
