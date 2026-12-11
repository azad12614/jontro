import { serveTool } from "../worker/serve-tool";
import { cropTool } from "./crop";

serveTool(cropTool);
