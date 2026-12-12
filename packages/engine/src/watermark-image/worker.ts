import { serveTool } from "../worker/serve-tool";
import { watermarkImageTool } from "./watermark-image";

serveTool(watermarkImageTool());
