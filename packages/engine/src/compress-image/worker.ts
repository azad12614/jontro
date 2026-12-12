import { serveTool } from "../worker/serve-tool";
import { compressImageTool } from "./compress-image";

serveTool(compressImageTool);
