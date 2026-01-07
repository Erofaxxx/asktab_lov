import { FunctionsHttpError, FunctionsRelayError } from "@supabase/supabase-js";

/**
 * Extracts a helpful, user-facing message from Supabase Edge Function errors.
 * For non-2xx responses, Supabase returns FunctionsHttpError with a Response in `context`.
 */
export async function getEdgeFunctionErrorMessage(err: unknown): Promise<string> {
  const error = err as any;
  if (!error) return "Неизвестная ошибка";

  const isFunctionsHttpError =
    error instanceof FunctionsHttpError || error?.name === "FunctionsHttpError";
  const isFunctionsRelayError =
    error instanceof FunctionsRelayError || error?.name === "FunctionsRelayError";

  const maybeResponse = error?.context;
  const canReadBody =
    maybeResponse &&
    typeof maybeResponse === "object" &&
    typeof (maybeResponse as Response).text === "function";

  if ((isFunctionsHttpError || isFunctionsRelayError) && canReadBody) {
    const res = maybeResponse as Response;

    let bodyText = "";
    try {
      bodyText = await res.text();
    } catch {
      // ignore
    }

    if (bodyText) {
      try {
        const json = JSON.parse(bodyText);
        return (
          json?.error ||
          json?.message ||
          json?.details ||
          json?.description ||
          bodyText
        );
      } catch {
        return bodyText;
      }
    }

    return `Ошибка функции (${res.status})`;
  }

  if (typeof error?.message === "string" && error.message) return error.message;
  return "Неизвестная ошибка";
}
