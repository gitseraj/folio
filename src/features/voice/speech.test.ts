import { describe, expect, it } from "vitest";
import {
  collectTranscript,
  describeVoiceError,
  isVoiceSupported,
} from "./speech";

function event(entries: Array<[string, boolean]>) {
  return {
    resultIndex: 0,
    results: Object.assign(
      entries.map(([text, isFinal]) => ({
        isFinal,
        0: { transcript: text },
      })),
      { length: entries.length },
    ),
  };
}

describe("collectTranscript", () => {
  it("separates final and interim results", () => {
    const result = collectTranscript(
      event([
        ["Add a ", true],
        ["heading about ", false],
        ["vectors", false],
      ]),
    );

    expect(result).toEqual({
      final: "Add a",
      interim: "heading about vectors",
    });
  });

  it("handles empty and final-only results", () => {
    expect(collectTranscript(event([]))).toEqual({ final: "", interim: "" });
    expect(collectTranscript(event([["Delete the note", true]]))).toEqual({
      final: "Delete the note",
      interim: "",
    });
  });
});

describe("describeVoiceError", () => {
  it("turns common recognition errors into guidance", () => {
    expect(describeVoiceError("not-allowed")).toMatch(/denied/i);
    expect(describeVoiceError("no-speech")).toMatch(/didn't hear/i);
    expect(describeVoiceError("audio-capture")).toMatch(/microphone/i);
    expect(describeVoiceError("network")).toMatch(/network/i);
    expect(describeVoiceError("aborted")).toBeNull();
    expect(describeVoiceError("audio-capture")).not.toBeNull();
  });
});

describe("isVoiceSupported", () => {
  it("is false without a browser SpeechRecognition implementation", () => {
    expect(isVoiceSupported()).toBe(false);
  });
});
