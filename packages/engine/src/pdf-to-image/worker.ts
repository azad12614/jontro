import { serveTool } from "../worker/serve-tool";
import { pdfToImageTool } from "./pdf-to-image";

serveTool(pdfToImageTool);
