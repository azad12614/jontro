import { serveTool } from "../worker/serve-tool";
import { cropImageTool } from "./crop-image";

serveTool(cropImageTool);
