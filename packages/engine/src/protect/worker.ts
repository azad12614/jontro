import { serveTool } from "../worker/serve-tool";
import { protectTool } from "./protect";

serveTool(protectTool);
