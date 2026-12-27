import { serveTool } from "../worker/serve-tool";
import { redactTool } from "./redact";

serveTool(redactTool);
