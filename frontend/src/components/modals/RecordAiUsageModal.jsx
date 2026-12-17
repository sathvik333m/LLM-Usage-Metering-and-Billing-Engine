import { useEffect, useState } from "react";
import { Loader2, Play, Sparkles, X } from "lucide-react";

const MODEL_GROUPS = [
  {
    provider: "OpenAI",
    models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1", "o3-mini"],
  },
  {
    provider: "Anthropic",
    models: ["claude-3-7-sonnet", "claude-3-5-haiku", "claude-3-opus"],
  },
  {
    provider: "Google",
    models: ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.0-flash"],
  },
  {
    provider: "DeepSeek & Meta",
    models: ["deepseek-r1", "deepseek-chat", "llama-3.3-70b"],
  },
  {
    provider: "Mistral & xAI",
    models: ["mistral-large", "codestral-latest", "grok-3"],
  },
];

export default function RecordAiUsageModal({
  open,
  initialMode = "AI_TOKEN",
  loading,
  onClose,
  onSubmitApiCall,
  onSubmitAiUsage,
}) {
  const [mode, setMode] = useState(initialMode);
  const [selectedModel, setSelectedModel] = useState("gpt-4o-mini");
  const [customModel, setCustomModel] = useState("");
  const [inputTokens, setInputTokens] = useState(1200);
  const [cachedInputTokens, setCachedInputTokens] = useState(300);
  const [outputTokens, setOutputTokens] = useState(450);
  const [reasoningTokens, setReasoningTokens] = useState(150);
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setValidationError("");
      if (initialMode === "AI_TOKEN" && selectedModel === "__none__") {
        setSelectedModel("gpt-4o-mini");
      }
    }
  }, [open, initialMode, selectedModel]);

  if (!open) return null;

  const isCustom = selectedModel === "__custom__";
  const isNone = selectedModel === "__none__";
  const effectiveModel = isCustom
    ? customModel.trim()
    : isNone
    ? null
    : selectedModel;

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError("");

    if (mode === "API_CALL") {
      if (isCustom && (!effectiveModel || effectiveModel.length > 100)) {
        setValidationError("Custom model name is required (max 100 characters).");
        return;
      }
      onSubmitApiCall({ modelName: effectiveModel });
      return;
    }

    if (!effectiveModel || effectiveModel.length > 100) {
      setValidationError("Model name is required (max 100 characters).");
      return;
    }

    const nums = {
      inputTokens: Number(inputTokens),
      cachedInputTokens: Number(cachedInputTokens),
      outputTokens: Number(outputTokens),
      reasoningTokens: Number(reasoningTokens),
    };

    for (const [k, v] of Object.entries(nums)) {
      if (!Number.isInteger(v) || v < 0) {
        setValidationError(`${k} must be a non-negative whole number.`);
        return;
      }
    }

    if (nums.cachedInputTokens > nums.inputTokens) {
      setValidationError("Cached input tokens cannot exceed input tokens.");
      return;
    }

    if (nums.inputTokens + nums.outputTokens + nums.reasoningTokens <= 0) {
      setValidationError("Total billable tokens must be greater than 0.");
      return;
    }

    onSubmitAiUsage({
      modelName: effectiveModel,
      ...nums,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="usage-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#171414] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3
              id="usage-modal-title"
              className="text-base font-semibold text-[#181313] dark:text-[#F5F0F0]"
            >
              {mode === "API_CALL" ? "Meter API Call" : "Meter AI Token Usage"}
            </h3>
            <p className="mt-0.5 text-xs text-[#6E6262] dark:text-[#A39A9A]">
              {mode === "API_CALL"
                ? "Record 1 API call and optionally tag the provider model."
                : "Select a provider model or enter a custom model identifier."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#8A7D7D] hover:text-[#181313] dark:text-[#A39A9A] dark:hover:text-[#F5F0F0]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-[#F3ECEA] dark:bg-[#090909] p-1 border border-[#E8DFDD] dark:border-[#282222]">
          <button
            type="button"
            onClick={() => {
              setMode("API_CALL");
              setValidationError("");
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              mode === "API_CALL"
                ? "bg-white dark:bg-[#171414] text-[#181313] dark:text-[#F5F0F0] shadow-xs"
                : "text-[#6E6262] dark:text-[#A39A9A]"
            }`}
          >
            API Call
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("AI_TOKEN");
              if (selectedModel === "__none__") setSelectedModel("gpt-4o-mini");
              setValidationError("");
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              mode === "AI_TOKEN"
                ? "bg-white dark:bg-[#171414] text-[#181313] dark:text-[#F5F0F0] shadow-xs"
                : "text-[#6E6262] dark:text-[#A39A9A]"
            }`}
          >
            AI Tokens
          </button>
        </div>

        {validationError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#E2BEBE] dark:border-[#C87575]/50 bg-[#F7EBEB] dark:bg-[#241A1A] px-3.5 py-2 text-xs text-[#8F3D3D] dark:text-[#E5B0B0]"
          >
            {validationError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="modelSelect"
              className="block text-xs font-medium text-[#181313] dark:text-[#F5F0F0] mb-1.5"
            >
              Provider &amp; Model {mode === "API_CALL" && "(optional)"}
            </label>
            <select
              id="modelSelect"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#090909] px-3 py-2 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none"
            >
              {mode === "API_CALL" && (
                <option value="__none__">No model tag (untagged API call)</option>
              )}
              {MODEL_GROUPS.map((group) => (
                <optgroup key={group.provider} label={group.provider}>
                  {group.models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </optgroup>
              ))}
              <optgroup label="Other">
                <option value="__custom__">Custom model name...</option>
              </optgroup>
            </select>
          </div>

          {isCustom && (
            <div>
              <label
                htmlFor="customModel"
                className="block text-xs font-medium text-[#181313] dark:text-[#F5F0F0] mb-1.5"
              >
                Custom Model Name
              </label>
              <input
                id="customModel"
                type="text"
                placeholder="e.g. qwen-2.5-72b-instruct"
                value={customModel}
                onChange={(e) => setCustomModel(e.target.value)}
                maxLength={100}
                className="w-full rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#090909] px-3 py-2 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none"
              />
            </div>
          )}

          {mode === "AI_TOKEN" && (
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="inputTokens"
                  className="block text-xs font-medium text-[#181313] dark:text-[#F5F0F0] mb-1"
                >
                  Input Tokens
                </label>
                <input
                  id="inputTokens"
                  type="number"
                  min={0}
                  value={inputTokens}
                  onChange={(e) => setInputTokens(e.target.value)}
                  className="w-full font-mono-num rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#090909] px-3 py-2 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="cachedInputTokens"
                  className="block text-xs font-medium text-[#181313] dark:text-[#F5F0F0] mb-1"
                >
                  Cached Input Tokens
                </label>
                <input
                  id="cachedInputTokens"
                  type="number"
                  min={0}
                  value={cachedInputTokens}
                  onChange={(e) => setCachedInputTokens(e.target.value)}
                  className="w-full font-mono-num rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#090909] px-3 py-2 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="outputTokens"
                  className="block text-xs font-medium text-[#181313] dark:text-[#F5F0F0] mb-1"
                >
                  Output Tokens
                </label>
                <input
                  id="outputTokens"
                  type="number"
                  min={0}
                  value={outputTokens}
                  onChange={(e) => setOutputTokens(e.target.value)}
                  className="w-full font-mono-num rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#090909] px-3 py-2 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reasoningTokens"
                  className="block text-xs font-medium text-[#181313] dark:text-[#F5F0F0] mb-1"
                >
                  Reasoning Tokens
                </label>
                <input
                  id="reasoningTokens"
                  type="number"
                  min={0}
                  value={reasoningTokens}
                  onChange={(e) => setReasoningTokens(e.target.value)}
                  className="w-full font-mono-num rounded-lg border border-[#E8DFDD] dark:border-[#282222] bg-white dark:bg-[#090909] px-3 py-2 text-sm text-[#181313] dark:text-[#F5F0F0] focus:border-[#A84B4B] dark:focus:border-[#C87575] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-lg border border-[#E8DFDD] dark:border-[#2F2828] px-3.5 py-2 text-sm font-medium text-[#181313] dark:text-[#F5F0F0] hover:bg-[#FAF7F6] dark:hover:bg-[#221D1D] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#A84B4B] hover:bg-[#923E3E] dark:bg-[#C87575] dark:hover:bg-[#D48787] dark:text-[#090909] disabled:opacity-60 px-4 py-2 text-sm font-semibold text-white transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Recording...
                </>
              ) : mode === "API_CALL" ? (
                <>
                  <Play className="h-4 w-4" />
                  Record API Call
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Record AI Usage
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
