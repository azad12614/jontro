import { serveTool } from "../worker/serve-tool";
import { mergeTool } from "./merge";

serveTool(mergeTool);
