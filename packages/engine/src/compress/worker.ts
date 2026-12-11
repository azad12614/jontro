import { serveTool } from "../worker/serve-tool";
import { compressTool } from "./compress";

serveTool(compressTool());
