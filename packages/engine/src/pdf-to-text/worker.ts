import { serveTool } from "../worker/serve-tool";
import { pdfToTextTool } from "./pdf-to-text";

serveTool(pdfToTextTool);
