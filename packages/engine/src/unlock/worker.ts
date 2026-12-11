import { serveTool } from "../worker/serve-tool";
import { unlockTool } from "./unlock";

serveTool(unlockTool);
