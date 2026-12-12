import { serveTool } from "../worker/serve-tool";
import { addTextTool } from "./add-text";

serveTool(addTextTool());
