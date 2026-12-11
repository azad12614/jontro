import { serveTool } from "../worker/serve-tool";
import { splitTool } from "./split";

serveTool(splitTool);
