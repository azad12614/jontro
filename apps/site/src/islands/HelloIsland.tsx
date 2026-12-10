import { useState } from "react";

import { Button } from "@/components/ui/button";

export function HelloIsland() {
  const [clicks, setClicks] = useState(0);
  return (
    <div className="flex items-center gap-4">
      <Button
        type="button"
        variant="key"
        onClick={() => {
          setClicks((count) => count + 1);
        }}
      >
        Say hello
      </Button>
      <output data-testid="hello-output">
        {clicks === 0 ? "No hello yet" : `Hello x${String(clicks)}`}
      </output>
    </div>
  );
}
