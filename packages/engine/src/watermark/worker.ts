import { serveTool } from "../worker/serve-tool";
import { watermarkTool } from "./watermark";

serveTool(watermarkTool);
