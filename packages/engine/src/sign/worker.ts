import { serveTool } from "../worker/serve-tool";
import { signTool } from "./sign";

serveTool(signTool);
