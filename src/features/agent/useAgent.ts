import { useCallback, useEffect, useRef, useState } from "react";
import { describeAgentError } from "./client";
import { runAgent } from "./runner";

export type AgentStatus = "idle" | "working" | "done" | "error";

export interface AgentState {
  status: AgentStatus;
  message: string | null;
  submit: (instruction: string) => Promise<void>;
}

export function useAgent(): AgentState {
  const [status, setStatus] = useState<AgentStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      controllerRef.current?.abort();
    };
  }, []);

  const submit = useCallback(async (instruction: string) => {
    if (instruction.trim().length === 0) return;

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setStatus("working");
    setMessage(null);

    try {
      const result = await runAgent(instruction, {
        signal: controller.signal,
        onProgress: (text) => {
          if (mountedRef.current && !controller.signal.aborted) setMessage(text);
        },
      });

      if (!mountedRef.current || controller.signal.aborted) return;
      setStatus("done");
      setMessage(result.text);
    } catch (error) {
      if (!mountedRef.current || controller.signal.aborted) return;
      setStatus("error");
      setMessage(describeAgentError(error));
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }, []);

  return { status, message, submit };
}
