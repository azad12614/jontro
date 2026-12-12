import { serveTool } from "../worker/serve-tool";
import { convertTool } from "./convert";

serveTool(convertTool);
