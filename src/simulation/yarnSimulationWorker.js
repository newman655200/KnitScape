import { Bimp } from "../lib/Bimp.js";
import { computeYarnSimulationData } from "./computeYarnSimulation.js";

export function handleYarnSimulationJob({ id, args }) {
  try {
    return { id, data: computeYarnSimulationData({ ...args, pattern: Bimp.fromJSON(args.pattern) }) };
  } catch (error) {
    return { id, error: { name: error.name, message: error.message, stack: error.stack } };
  }
}

if (typeof WorkerGlobalScope !== "undefined" && globalThis instanceof WorkerGlobalScope) {
  globalThis.onmessage = ({ data }) => globalThis.postMessage(handleYarnSimulationJob(data));
}
